import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

// vi.mock rather than MSW: no HTTP involved; Link needs a mounted router and
// the sign-in button would load Better Auth's client.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className, to }: Record<string, never>) => (
    <a className={className} href={to}>
      {children}
    </a>
  ),
}))
vi.mock('@/lib/auth-client', () => ({
  authClient: { signIn: { social: vi.fn() } },
}))

import { Landing } from '@/components/Landing'

afterEach(cleanup)

describe('Landing (public homepage)', () => {
  it('leads with what dinnertable is, in one h1', () => {
    render(<Landing />)
    const h1 = screen.getAllByRole('heading', { level: 1 })
    expect(h1).toHaveLength(1)
    expect(h1[0].textContent).toMatch(/kept at one table/)
  })

  it('offers a way to sign in', () => {
    render(<Landing />)
    expect(
      screen.getAllByRole('link', { name: 'Sign in' })[0].getAttribute('href'),
    ).toBe('/login')
    expect(
      screen.getAllByRole('button', { name: 'Sign in with Google' }).length,
    ).toBeGreaterThan(0)
  })

  it('labels the showcase as sample content', () => {
    render(<Landing />)
    expect(screen.getByText(/made up for this page/)).toBeTruthy()
    expect(screen.getAllByText('Sample').length).toBeGreaterThanOrEqual(2)
  })

  it('shows stove mode with tickable sample ingredients', () => {
    render(<Landing />)
    expect(
      screen.getByRole('checkbox', { name: '1 cup buttermilk' }),
    ).toBeTruthy()
  })
})
