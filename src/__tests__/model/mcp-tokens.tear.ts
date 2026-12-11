/**
 * Model test: API tokens for agents (ADR-0015) through their whole life.
 * Members create tokens, revoke them, and agents call /mcp with them, two
 * actions at a time (a revoke can race a call, as in production). The app
 * is the real code: serveMcp, verifyToken, createToken, revokeToken, on a
 * real SQLite with every migration applied, bound as the Worker's env.DB.
 *
 *   bun run test:model
 *   tear test src/__tests__/model/mcp-tokens.tear.ts --runs 200
 */
import { assert, choice, expect, host, test } from '@anomaly/tear/mbt'
import { env } from '../_setup/cloudflare-workers'

// Under Bun, `cloudflare:workers` is the same stand-in vitest aliases it to.
import type { Choice } from '@anomaly/tear/mbt'

;(
  globalThis as unknown as {
    Bun: {
      plugin: (p: {
        name: string
        setup: (b: {
          module: (
            id: string,
            load: () => { exports: object; loader: 'object' },
          ) => void
        }) => void
      }) => void
    }
  }
).Bun.plugin({
  name: 'cloudflare-workers-stub',
  setup: (b) =>
    b.module('cloudflare:workers', () => ({
      exports: { env },
      loader: 'object',
    })),
})
const { bindSqliteDb } = await import('../_setup/sqlite-db')
const { serveMcp } = await import('../../server/mcp/endpoint')
const { createToken, revokeToken } = await import('../../server/mcp/tokens')

const MEMBERS = [1, 2] as const
type Member = (typeof MEMBERS)[number]

type Act =
  | { op: 'create'; member: Member; n?: number }
  | { op: 'revoke'; member: Member; n: number }
  | { op: 'call'; n: number }
  | { op: 'call-unknown' }

type Reply =
  { n: number } | { ok: true } | { status: number; ids?: Array<number> }

interface Token {
  id: string
  token: string
  member: Member
}

interface App {
  sqlite: ReturnType<typeof bindSqliteDb>['sqlite']
  /** Tokens as created, by creation order. Plaintext lives only here. */
  tokens: Array<Token>
}

interface Snap {
  tokens: Array<{ n: number; member: number; revoked: boolean }>
}

interface State {
  /** Per token n: its member, and the step a revoke of it completed in. */
  made: Array<{
    member: Member
    revokedInStep: number | null
    revokeSent: boolean
  }>
}

const mcp = host<App, Act, Reply, Snap>({
  open() {
    const { sqlite } = bindSqliteDb()
    sqlite.exec(`
      INSERT INTO members (id, email, display_name) VALUES (1, 'a@example.com', 'A'), (2, 'b@example.com', 'B');
      INSERT INTO sections (id, name, sort_order) VALUES (1, 'Mains', 0);
      INSERT INTO recipes (id, title, section_id, added_by_id) VALUES (1, 'Pot Roast', 1, 2), (2, 'Pie', 1, 1);
    `)
    return { sqlite, tokens: [] }
  },
  async act(app, a) {
    switch (a.op) {
      case 'create': {
        // n is fixed when the action is sent, so two creates in one round
        // land in the order the model numbered them.
        const n = a.n!
        const made = await createToken(a.member, `agent ${n}`)
        app.tokens[n] = { ...made, member: a.member }
        return { n }
      }
      case 'revoke':
        await revokeToken(a.member, app.tokens[a.n].id)
        return { ok: true }
      case 'call':
      case 'call-unknown': {
        const token =
          a.op === 'call'
            ? app.tokens[a.n].token
            : 'dt_unknownunknownunknownunknownunknownunknow'
        const res = await serveMcp(
          new Request('https://dinnertable.cc/mcp', {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'tools/call',
              params: { name: 'list_recipes', arguments: {} },
            }),
          }),
        )
        if (res.status !== 200) return { status: res.status }
        const body = (await res.json()) as {
          result?: { structuredContent?: { recipes?: Array<{ id: number }> } }
        }
        return {
          status: 200,
          ids: body.result?.structuredContent?.recipes?.map((r) => r.id),
        }
      }
    }
  },
  observe(app) {
    const rows = app.sqlite
      .prepare('SELECT id, member_id, revoked_at FROM api_tokens')
      .all() as Array<{ id: string; member_id: number; revoked_at: unknown }>
    return {
      tokens: [...app.tokens.entries()]
        .filter(([, t]) => t)
        .map(([n, t]) => {
          const row = rows.find((r) => r.id === t.id)
          return {
            n,
            member: row?.member_id ?? -1,
            revoked: row?.revoked_at != null,
          }
        }),
    }
  },
})

export default test<Act, State, { mcp: typeof mcp }>({
  id: 'mcp-token-lifecycle',
  maxSteps: 10,
  concurrency: 2,
  hosts: { mcp },
  state: () => ({ made: [] }),
  choices(w): Array<Choice<Act>> {
    const out: Array<Choice<Act>> = MEMBERS.map((member) =>
      choice<Act>({ op: 'create', member }),
    )
    out.push(choice<Act>({ op: 'call-unknown' }))
    w.state.made.forEach((_t, n) => {
      out.push(choice<Act>({ op: 'call', n }, 3))
      // The owner revokes; another member trying it must change nothing.
      for (const member of MEMBERS)
        out.push(choice<Act>({ op: 'revoke', member, n }))
    })
    return out
  },
  act(w, a) {
    if (a.op === 'create') {
      const n = w.state.made.length
      w.state.made.push({
        member: a.member,
        revokedInStep: null,
        revokeSent: false,
      })
      w.hosts.mcp.send({ ...a, n })
      return
    }
    if (a.op === 'revoke' && w.state.made[a.n].member === a.member)
      w.state.made[a.n].revokeSent = true
    w.hosts.mcp.send(a)
  },
  reply(w, sent, reply) {
    const a = sent.action
    if (a.op === 'revoke' && w.state.made[a.n].member === a.member) {
      const t = w.state.made[a.n]
      t.revokedInStep ??= sent.step
    }
    if (a.op === 'call-unknown') {
      expect((reply as { status: number }).status, 'unknown-refused').toEqual(
        401,
      )
    }
    if (a.op === 'call') {
      const t = w.state.made[a.n]
      const status = (reply as { status: number }).status
      if (t.revokedInStep !== null && t.revokedInStep < sent.step) {
        assert(
          status === 401,
          'revoked-refused',
          `token ${a.n} was revoked in step ${t.revokedInStep}, but a call in step ${sent.step} got ${status}`,
        )
      } else if (!t.revokeSent) {
        expect(status, 'live-token-works').toEqual(200)
      }
    }
  },
  check(w) {
    // hash-only: no token is ever stored in plaintext, in any column.
    const app = w.apps.mcp
    const stored = JSON.stringify(
      app.sqlite.prepare('SELECT * FROM api_tokens').all(),
    )
    for (const t of app.tokens.filter(Boolean))
      assert(
        !stored.includes(t.token),
        'hash-only',
        `token ${t.token.slice(0, 10)}… is stored in plaintext`,
      )
    // Only the owner's revoke takes: the database agrees with the model.
    for (const s of w.snapshots.mcp.tokens) {
      const m = w.state.made[s.n]
      if (!m) continue
      expect(s.member, 'owner-recorded').toEqual(m.member)
      if (!m.revokeSent)
        expect(s.revoked, 'revoke-only-by-owner').toEqual(false)
    }
  },
})
