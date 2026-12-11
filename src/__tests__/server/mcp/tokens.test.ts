import { beforeEach, describe, expect, it } from 'vitest'
import { bindSqliteDb } from '@test/sqlite-db'

import {
  REQUESTS_PER_MINUTE,
  bearerToken,
  createToken,
  hashToken,
  newToken,
  verifyToken,
} from '@/server/mcp/tokens'

describe('API tokens', () => {
  it('are long, random and URL-safe', () => {
    const a = newToken()
    expect(a).toMatch(/^dt_[A-Za-z0-9_-]{43}$/)
    expect(newToken()).not.toBe(a)
  })

  it('are stored as their SHA-256', async () => {
    expect(await hashToken('dt_abc')).toBe(await hashToken('dt_abc'))
    expect(await hashToken('dt_abc')).toMatch(/^[0-9a-f]{64}$/)
    expect(await hashToken('dt_abc')).not.toBe(await hashToken('dt_abd'))
  })

  it('come only from a Bearer header with our prefix', () => {
    expect(bearerToken('Bearer dt_abc')).toBe('dt_abc')
    expect(bearerToken('bearer   dt_abc')).toBe('dt_abc')
    expect(bearerToken('Bearer sl_abc')).toBeNull()
    expect(bearerToken('Basic dt_abc')).toBeNull()
    expect(bearerToken(null)).toBeNull()
  })
})

describe('verifyToken', () => {
  let sqlite: ReturnType<typeof bindSqliteDb>['sqlite']

  // A real SQLite with every migration, bound as env.DB for the app's db().
  // Revocation and storage over sequences of calls are in the model test
  // (src/__tests__/model/mcp-tokens.tear.ts); these are single examples.
  beforeEach(() => {
    sqlite = bindSqliteDb().sqlite
    sqlite.exec(
      "INSERT INTO members (id, email, display_name) VALUES (1, 'blaze@example.com', 'Blaze')",
    )
  })

  it('identifies the member and scopes, and never stores the token itself', async () => {
    const { id, token } = await createToken(1, 'Claude', ['read', 'add'])
    const caller = await verifyToken(token)
    expect(caller).toMatchObject({
      tokenId: id,
      agentName: 'Claude',
      memberId: 1,
      memberName: 'Blaze',
      scopes: ['read', 'add'],
      retryAfter: 0,
    })
    const stored = sqlite.prepare('SELECT * FROM api_tokens').all()
    expect(JSON.stringify(stored)).not.toContain(token)
    expect(stored[0]).toMatchObject({ prefix: token.slice(0, 10) })
  })

  it('refuses an unknown token', async () => {
    expect(await verifyToken(newToken())).toBeNull()
  })

  it(`allows ${REQUESTS_PER_MINUTE} requests a minute, then says how long to wait`, async () => {
    const { token } = await createToken(1, 'Busy')
    const start = new Date('2026-11-02T12:00:00Z')
    for (let i = 0; i < REQUESTS_PER_MINUTE; i++) {
      expect((await verifyToken(token, start))!.retryAfter).toBe(0)
    }
    const later = new Date(start.getTime() + 20_000)
    expect((await verifyToken(token, later))!.retryAfter).toBe(40)
    // A new window opens a minute after the first request.
    const next = new Date(start.getTime() + 61_000)
    expect((await verifyToken(token, next))!.retryAfter).toBe(0)
  })
})
