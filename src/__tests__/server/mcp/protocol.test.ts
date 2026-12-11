import { describe, expect, it } from 'vitest'
import { gen, property } from '@anomaly/tear/pbt'
import type { Gen } from '@anomaly/tear/pbt'
import { propTest } from '@anomaly/tear/pbt/vitest'
import { z } from 'zod'
import { handleMcp, tool } from '@/server/mcp/protocol'
import { GENERIC_MESSAGE, UserError } from '@/lib/user-error'

const echo = tool({
  name: 'echo',
  title: 'Echo',
  description: 'Says it back',
  input: z.object({ word: z.string() }),
  call: ({ word }) => Promise.resolve({ said: word }),
})
const broken = tool({
  name: 'broken',
  title: 'Broken',
  description: 'Always fails',
  input: z.object({}),
  call: () => Promise.reject(new UserError('no such recipe')),
})
const leaky = tool({
  name: 'leaky',
  title: 'Leaky',
  description: 'Fails with internals',
  input: z.object({}),
  call: () => Promise.reject(new Error('D1_ERROR: no such column: secret')),
})
const tools = [echo, broken]
const req = (method: string, params?: object, id: number | string = 1) => ({
  jsonrpc: '2.0',
  id,
  method,
  ...(params ? { params } : {}),
})

describe('handleMcp', () => {
  it('agrees a protocol version, falling back to the newest it knows', async () => {
    const known = await handleMcp(
      req('initialize', { protocolVersion: '2025-06-18' }),
      tools,
      'Hi',
    )
    expect(known).toMatchObject({
      id: 1,
      result: {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'dinnertable' },
        instructions: 'Hi',
      },
    })
    const unknown = await handleMcp(
      req('initialize', { protocolVersion: '1999-01-01' }),
      tools,
    )
    expect(unknown).toMatchObject({ result: { protocolVersion: '2025-11-25' } })
  })

  it('lists tools with JSON Schema inputs', async () => {
    const r = await handleMcp(req('tools/list'), tools)
    expect(r).toMatchObject({
      result: {
        tools: [
          {
            name: 'echo',
            inputSchema: {
              type: 'object',
              properties: { word: { type: 'string' } },
              required: ['word'],
            },
          },
          { name: 'broken' },
        ],
      },
    })
  })

  it('calls a tool, returning text and structured content', async () => {
    const r = await handleMcp(
      req('tools/call', { name: 'echo', arguments: { word: 'hi' } }, 'a'),
      tools,
    )
    expect(r).toEqual({
      jsonrpc: '2.0',
      id: 'a',
      result: {
        content: [{ type: 'text', text: '{\n  "said": "hi"\n}' }],
        structuredContent: { said: 'hi' },
      },
    })
  })

  it('returns bad arguments and tool failures as tool errors the model can read', async () => {
    const bad = await handleMcp(
      req('tools/call', { name: 'echo', arguments: { word: 3 } }),
      tools,
    )
    expect(bad).toMatchObject({ result: { isError: true } })
    const failed = await handleMcp(req('tools/call', { name: 'broken' }), tools)
    expect(failed).toMatchObject({
      result: { isError: true, content: [{ text: 'no such recipe' }] },
    })
  })

  it('reports any other failure and tells the model only that it failed', async () => {
    const reported: Array<[string, unknown]> = []
    const failed = await handleMcp(
      req('tools/call', { name: 'leaky' }),
      [leaky],
      undefined,
      (name, error) => {
        reported.push([name, error])
        return Promise.resolve()
      },
    )
    expect(failed).toMatchObject({
      result: { isError: true, content: [{ text: GENERIC_MESSAGE }] },
    })
    expect(reported).toHaveLength(1)
    expect(reported[0][0]).toBe('leaky')
  })
})

// Any JSON an agent could send: scalars, arrays and objects (depth <= 3),
// and JSON-RPC-shaped messages with the fields right, wrong or missing.
type Json =
  null | boolean | number | string | Array<Json> | { [k: string]: Json }
const scalar: Gen<Json> = gen.oneOf(
  gen.constant(null),
  gen.bool(),
  gen.constantFrom(0, 1, -1, 1.5, 1e21),
  gen.constantFrom('', '2.0', 'echo', 'tools/call', 'x'),
)
const json = gen.recursive<Json>(
  scalar,
  (self) =>
    gen.oneOf(
      gen.array(self, { maxLength: 3 }),
      gen.dictionary(gen.constantFrom('a', 'name', 'word', 'id'), self, {
        maxLength: 3,
      }),
    ),
  { maxDepth: 3 },
)
const absent = gen.constant(undefined)
const message = gen
  .record({
    jsonrpc: gen.frequency([
      [10, gen.constant('2.0')],
      [1, absent],
      [1, json],
    ]),
    id: gen.frequency([
      [5, gen.constantFrom(1, 7, 'a', 'req-2')],
      [1, absent],
      [1, json],
    ]),
    method: gen.frequency([
      [
        6,
        gen.constantFrom(
          'initialize',
          'ping',
          'tools/list',
          'tools/call',
          'notifications/initialized',
          'resources/list',
        ),
      ],
      [1, absent],
      [1, json],
    ]),
    params: gen.frequency([
      [2, absent],
      [1, json],
      [
        4,
        gen.record({
          name: gen.oneOf(
            gen.constantFrom('echo', 'broken', 'leaky', 'nope'),
            json,
          ),
          arguments: gen.oneOf(absent, json, gen.record({ word: json })),
          protocolVersion: gen.oneOf(
            absent,
            gen.constantFrom('2025-06-18', '1999-01-01'),
          ),
        }),
      ],
    ]),
  })
  .map((m) => {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(m)) if (v !== undefined) out[k] = v
    return out
  })

const validId = (id: unknown) =>
  typeof id === 'string' || typeof id === 'number'
// JSON-RPC 2.0 (MCP uses by-name params): params, if given, is an object.
const validParams = (p: unknown) =>
  p === undefined || (typeof p === 'object' && p !== null && !Array.isArray(p))

describe('handleMcp on any message', () => {
  propTest(
    'handleMcp answers any JSON with a well-formed JSON-RPC reply, echoing the id',
    property(
      gen.frequency([
        [4, message],
        [1, json],
      ]),
      async (msg, cx) => {
        const reported: Array<string> = []
        const reply = await handleMcp(msg, [echo, broken, leaky], 'Hi', (t) => {
          reported.push(t)
          return Promise.resolve()
        })
        const m = (msg ?? {}) as Record<string, unknown>
        const isRequest =
          typeof msg === 'object' &&
          msg !== null &&
          !Array.isArray(msg) &&
          m.jsonrpc === '2.0' &&
          validId(m.id) &&
          typeof m.method === 'string' &&
          validParams(m.params)
        if (reply === null) {
          cx.collect('no reply')
          // Only a notification or a response goes unanswered.
          expect(isRequest, 'null-only-for-non-requests').toBe(false)
          expect(m.jsonrpc, 'null-only-for-json-rpc').toBe('2.0')
          return
        }
        const r = reply as Record<string, unknown>
        cx.collect(
          'error' in r
            ? `error ${(r.error as { code: number }).code}`
            : 'result',
        )
        expect(r.jsonrpc, 'jsonrpc-2.0').toBe('2.0')
        expect('result' in r !== 'error' in r, 'result-xor-error').toBe(true)
        expect(JSON.parse(JSON.stringify(r)), 'serializable').toEqual(r)
        if ('error' in r) {
          const e = r.error as { code: unknown; message: unknown }
          expect(Number.isInteger(e.code), 'error-code-integer').toBe(true)
          expect(typeof e.message, 'error-message-string').toBe('string')
        }
        expect(r.id, 'id-echoed').toEqual(isRequest ? m.id : null)
        // Only the leaky tool's failure is ever reported, never shown.
        expect(
          reported.every((t) => t === 'leaky'),
          'reports-only-failures',
        ).toBe(true)
        expect(JSON.stringify(r), 'no-internals-leak').not.toContain('D1_ERROR')
      },
    ),
  )
})
