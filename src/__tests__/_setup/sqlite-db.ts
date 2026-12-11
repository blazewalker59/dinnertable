// A real database for server tests: every migration in drizzle/ applied to
// an in-memory SQLite (node:sqlite, which has FTS5, in Node and in Bun),
// behind a small D1 binding shim, so Drizzle's D1 driver runs exactly as in
// the Worker (objects from .all(), arrays from .raw()). bindSqliteDb() binds
// it as env.DB, so the app's own db() reads it: no mock of our modules.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { env } from 'cloudflare:workers'
import { drizzle } from 'drizzle-orm/d1'
import type { SQLInputValue } from 'node:sqlite'
import * as schema from '@/db/schema'

// Relative to this file, so it works from any cwd (tear runs from the
// test's directory). A string path: jsdom replaces the global URL.
const MIGRATIONS = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../drizzle',
)

function d1Shim(sqlite: DatabaseSync) {
  const statement = (query: string, params: Array<SQLInputValue> = []) => ({
    bind: (...p: Array<SQLInputValue>) => statement(query, p),
    all: async () => ({
      results: sqlite.prepare(query).all(...params),
      success: true,
      meta: {},
    }),
    raw: async () => {
      const s = sqlite.prepare(query)
      s.setReturnArrays(true)
      return s.all(...params)
    },
    first: async (col?: string) => {
      const row = sqlite.prepare(query).get(...params) as
        Record<string, unknown> | undefined
      return col ? (row?.[col] ?? null) : (row ?? null)
    },
    run: async () => {
      const r = sqlite.prepare(query).run(...params)
      return {
        success: true,
        meta: { changes: r.changes, last_row_id: r.lastInsertRowid },
      }
    },
  })
  return {
    prepare: (query: string) => statement(query),
    batch: async (stmts: Array<{ all: () => Promise<unknown> }>) =>
      Promise.all(stmts.map((s) => s.all())),
    exec: async (query: string) => {
      sqlite.exec(query)
      return { count: 1, duration: 0 }
    },
  }
}

export function sqliteDb() {
  const sqlite = new DatabaseSync(':memory:')
  const files = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()
  for (const file of files) {
    const text = readFileSync(join(MIGRATIONS, file), 'utf8')
    for (const stmt of text.split('--> statement-breakpoint')) {
      if (stmt.trim()) sqlite.exec(stmt)
    }
  }
  const d1 = d1Shim(sqlite)
  const db = drizzle(d1 as never, { schema })
  return { sqlite, db, d1 }
}

/** A fresh database, bound as the Worker's env.DB. */
export function bindSqliteDb() {
  const made = sqliteDb()
  ;(env as unknown as Record<string, unknown>).DB = made.d1
  return made
}
