# dinnertable

A single-household family recipe shelf — surface, create, and share family
recipes, including photographed handwritten recipe cards.

Live at [dinnertable.cc](https://dinnertable.cc). Signed out, `/` is a public
homepage built from sample content only; everything else is family members
only (Google sign-in + email allowlist, ADR-0014). The link-preview image is
`public/og.png`, rendered from `scripts/og-image.html` by
`node scripts/og-image.mjs`.

## Stack

- **TanStack Start** on **Cloudflare Workers** (`@cloudflare/vite-plugin`)
- **D1** (Drizzle ORM; FTS5 for search) + **R2** (image originals) +
  **Cloudflare Image Transformations** (thumbnails)
- **Cloudflare Access** for auth (email allowlist, no in-app auth code)

## Design docs

- [docs/DOMAIN.md](docs/DOMAIN.md) — entities, relationships, invariants
- [docs/GLOSSARY.md](docs/GLOSSARY.md) — the project's ubiquitous language
- [docs/adr/](docs/adr/) — one ADR per design decision

## Development

```sh
bun install
bun run dev        # wrangler local D1/R2 emulation
bun run ci         # format, lint, types, tests (tear properties), model test, build
bun run ship       # ci, then remote D1 migrations, deploy dist/, /health smoke
```

Toolchain: Bun 1.4.5 (`packageManager`) and Node 24 (`.node-version`; vitest
runs on Node and the tests use `node:sqlite`). CI is the shared
`blazewalker59/ci` workflow: `bun run ci` on PRs, deploy on main, and a
nightly deep tear run (`bun run nightly`).

Tests: tear properties live beside the examples in `src/__tests__/**`
(`*.test.ts`, run by vitest); the model test of API tokens is
`src/__tests__/model/mcp-tokens.tear.ts` (`bun run test:model`). A failing
property prints a `PBT_REPLAY=…` line, and a failing model run a
`tear test … --replay …` command; either reproduces the failure exactly.

Family recipe content (the source PDF and extracted seed data) is deliberately
not committed; seeding runs locally against remote D1.
