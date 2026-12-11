import { describe, it, expect, vi } from 'vitest'

// vi.mock rather than MSW: getMe is a TanStack Start server function that
// needs the Start runtime to import. Only the static head() is under test.
vi.mock('@/server/members', () => ({ getMe: vi.fn() }))
vi.mock('@/server/recipes', () => ({ searchRecipes: vi.fn() }))

import { Route } from '@/routes/__root'

type Meta = { name?: string; property?: string; content?: string }

function headFor(loaderData?: { origin: string }) {
  return Route.options.head?.({ loaderData } as never) as { meta: Array<Meta> }
}

function meta(name: string, loaderData?: { origin: string }) {
  return headFor(loaderData).meta.find(
    (m) => m.name === name || m.property === name,
  )?.content
}

describe('root head (installed iOS app)', () => {
  it('does not use a translucent status bar, which iOS blurs content under', () => {
    expect(meta('apple-mobile-web-app-status-bar-style')).toBe('default')
  })

  it('exposes safe-area insets so the header can pad below the status bar', () => {
    expect(meta('viewport')).toContain('viewport-fit=cover')
  })

  it('colors the status bar to match the solid white header', () => {
    expect(meta('theme-color')).toBe('#ffffff')
  })
})

describe('root head (link previews)', () => {
  const origin = { origin: 'https://example.test' }

  it('uses a large-image card with absolute URLs from the request host', () => {
    expect(meta('twitter:card', origin)).toBe('summary_large_image')
    expect(meta('og:image', origin)).toBe('https://example.test/og.png')
    expect(meta('twitter:image', origin)).toBe('https://example.test/og.png')
    expect(meta('og:url', origin)).toBe('https://example.test/')
  })

  it('describes the 1200×630 image and the site', () => {
    expect(meta('og:image:width')).toBe('1200')
    expect(meta('og:image:height')).toBe('630')
    expect(meta('og:title')).toMatch(/dinnertable/)
    expect(meta('og:description')).toMatch(/stove mode/)
  })

  it('falls back to the production origin', () => {
    expect(meta('og:image')).toBe('https://dinnertable.cc/og.png')
  })
})
