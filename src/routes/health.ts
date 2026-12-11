import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'

// Post-deploy smoke check: the Worker answers and D1 is reachable. Public,
// no data: just `select 1`.
export const Route = createFileRoute('/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await env.DB.prepare('select 1').first()
          return Response.json(
            { ok: true, db: 'ok' },
            { headers: { 'cache-control': 'no-store' } },
          )
        } catch {
          return Response.json(
            { ok: false, db: 'error' },
            { status: 503, headers: { 'cache-control': 'no-store' } },
          )
        }
      },
    },
  },
})
