import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { typicalRecipe } from '@test/share-card-fixtures'
import { ShareCardButton } from '@/components/ShareCardButton'

const render$ = vi.hoisted(() => ({ renderCardPng: vi.fn() }))
vi.mock('@/lib/share-card-render', () => render$)

const nav = navigator as unknown as Record<string, unknown>
const win = window as unknown as Record<string, unknown>

function setTouch(coarse: boolean) {
  win.matchMedia = (q: string) => ({ matches: coarse && q.includes('coarse') })
}

beforeEach(() => {
  render$.renderCardPng.mockReset()
  render$.renderCardPng.mockResolvedValue(
    new Blob(['png'], { type: 'image/png' }),
  )
  // Idle callbacks run on the next timer tick in tests.
  win.requestIdleCallback = (fn: () => void) => setTimeout(fn, 0)
  win.cancelIdleCallback = (id: number) => clearTimeout(id)
  URL.createObjectURL = vi.fn(() => 'blob:card')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  for (const k of ['share', 'canShare', 'clipboard']) delete nav[k]
  for (const k of ['ClipboardItem', 'matchMedia']) delete win[k]
})

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)))

describe('ShareCardButton', () => {
  it('is a labelled button that makes no card until needed on desktop', async () => {
    setTouch(false)
    render(<ShareCardButton recipe={typicalRecipe} />)
    const button = screen.getByRole('button', {
      name: 'Share recipe as an image',
    })
    expect(button.textContent).toContain('Share')
    await flush()
    expect(render$.renderCardPng).not.toHaveBeenCalled()
  })

  it('desktop: copies the card and offers a download', async () => {
    setTouch(false)
    const write = vi.fn().mockResolvedValue(undefined)
    nav.clipboard = { write }
    win.ClipboardItem = class {
      constructor(public items: unknown) {}
    }
    render(<ShareCardButton recipe={typicalRecipe} photoSrc="/img/abc/full" />)
    fireEvent.click(screen.getByRole('button', { name: /share recipe/i }))
    // The clipboard write starts inside the click.
    expect(write).toHaveBeenCalledTimes(1)
    expect(render$.renderCardPng).toHaveBeenCalledWith(typicalRecipe, {
      photoSrc: '/img/abc/full',
    })
    await flush()
    expect(screen.getByRole('status').textContent).toContain(
      'Recipe card copied',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Download' }))
    await flush()
    expect(screen.getByRole('status').textContent).toContain('saved')
  })

  it('phone: pre-renders, then opens the share sheet on tap', async () => {
    setTouch(true)
    const share = vi.fn().mockResolvedValue(undefined)
    nav.share = share
    nav.canShare = (d: ShareData) => !!d.files?.length
    render(<ShareCardButton recipe={typicalRecipe} />)
    await flush()
    await flush()
    expect(render$.renderCardPng).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /share recipe/i }))
    // Ready card: share() runs synchronously inside the tap.
    expect(share).toHaveBeenCalledTimes(1)
    await flush()
    expect(screen.getByRole('status').textContent).toBe('')
    // Rendered once, reused.
    expect(render$.renderCardPng).toHaveBeenCalledTimes(1)
  })

  it('phone: says nothing when the share sheet is cancelled', async () => {
    setTouch(true)
    nav.share = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error(), { name: 'AbortError' }))
    nav.canShare = () => true
    render(<ShareCardButton recipe={typicalRecipe} />)
    await flush()
    await flush()
    fireEvent.click(screen.getByRole('button', { name: /share recipe/i }))
    await flush()
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('phone: tapped before the card was ready, asks for one more tap', async () => {
    setTouch(true)
    let resolve!: (b: Blob) => void
    render$.renderCardPng.mockReturnValue(
      new Promise<Blob>((r) => (resolve = r)),
    )
    const share = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error(), { name: 'NotAllowedError' }),
      )
      .mockResolvedValueOnce(undefined)
    nav.share = share
    nav.canShare = () => true
    render(<ShareCardButton recipe={typicalRecipe} />)
    await flush()
    const button = screen.getByRole('button', { name: /share recipe/i })
    fireEvent.click(button)
    expect(button.textContent).toContain('Preparing…')
    expect(button.getAttribute('aria-busy')).toBe('true')
    await act(async () => resolve(new Blob(['png'])))
    await flush()
    expect(screen.getByRole('status').textContent).toContain('Tap Share again')
    fireEvent.click(button)
    expect(share).toHaveBeenCalledTimes(2)
  })

  it('shows an error, and tries a fresh render next time, if rendering fails', async () => {
    setTouch(false)
    render$.renderCardPng.mockRejectedValueOnce(new Error('canvas'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ShareCardButton recipe={typicalRecipe} />)
    fireEvent.click(screen.getByRole('button', { name: /share recipe/i }))
    await flush()
    await flush()
    expect(screen.getByRole('status').textContent).toContain(
      'Couldn’t make the recipe card',
    )
    fireEvent.click(screen.getByRole('button', { name: /share recipe/i }))
    expect(render$.renderCardPng).toHaveBeenCalledTimes(2)
  })
})
