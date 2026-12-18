import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  canShareFiles,
  cardFilename,
  deliverCard,
  pickShareMode,
} from '@/lib/share-card'

// Fake browser surfaces, passed in explicitly so each branch is reachable.
function fakeEnv({
  share,
  canShare,
  clipboardWrite,
  clipboardItem = true,
  coarse = false,
}: {
  share?: (data: ShareData) => Promise<void>
  canShare?: (data: ShareData) => boolean
  clipboardWrite?: (items: Array<unknown>) => Promise<void>
  clipboardItem?: boolean
  coarse?: boolean
}) {
  class FakeClipboardItem {
    constructor(public items: Record<string, unknown>) {}
  }
  const nav = {
    share,
    canShare,
    clipboard: clipboardWrite ? { write: clipboardWrite } : undefined,
  }
  const win = {
    ClipboardItem: clipboardItem ? FakeClipboardItem : undefined,
    matchMedia: (q: string) => ({ matches: coarse && q.includes('coarse') }),
  }
  return {
    navigator: nav as unknown as Navigator,
    window: win as unknown as Window & typeof globalThis,
  }
}

const png = () => new Blob(['png'], { type: 'image/png' })
const domError = (name: string) => Object.assign(new Error(name), { name })

let clicked: Array<string>
beforeEach(() => {
  clicked = []
  URL.createObjectURL = vi.fn(() => 'blob:card')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push(this.download)
  })
})
afterEach(() => vi.restoreAllMocks())

describe('pickShareMode', () => {
  const sharing = {
    share: vi.fn(),
    canShare: (d: ShareData) => !!d.files?.length,
  }

  it('shares on touch devices that can share files', () => {
    expect(pickShareMode(fakeEnv({ ...sharing, coarse: true }))).toBe('share')
  })

  it('copies on desktops, even if they can share files', () => {
    expect(pickShareMode(fakeEnv({ ...sharing, coarse: false }))).toBe('copy')
  })

  it('copies on touch devices without file sharing', () => {
    expect(pickShareMode(fakeEnv({ coarse: true }))).toBe('copy')
    expect(
      pickShareMode(
        fakeEnv({ share: vi.fn(), canShare: () => false, coarse: true }),
      ),
    ).toBe('copy')
  })

  it('treats a throwing canShare as unsupported', () => {
    expect(
      canShareFiles(
        fakeEnv({
          share: vi.fn(),
          canShare: () => {
            throw new TypeError('nope')
          },
        }),
      ),
    ).toBe(false)
  })
})

describe('deliverCard: share mode', () => {
  const args = (blob: Blob | Promise<Blob>) => ({
    mode: 'share' as const,
    blob,
    filename: 'curry.png',
    title: 'Curry',
  })

  it('shares the PNG as a file with the recipe title', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const out = await deliverCard(args(png()), fakeEnv({ share }))
    expect(out).toBe('shared')
    const data = share.mock.calls[0][0] as ShareData
    expect(data.title).toBe('Curry')
    expect(data.files![0].name).toBe('curry.png')
    expect(data.files![0].type).toBe('image/png')
  })

  it('calls share() synchronously when the card is ready (keeps the iOS gesture)', () => {
    const share = vi.fn().mockResolvedValue(undefined)
    void deliverCard(args(png()), fakeEnv({ share }))
    // No await yet: share must already have been called.
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('is silent when the user closes the share sheet', async () => {
    const share = vi.fn().mockRejectedValue(domError('AbortError'))
    expect(await deliverCard(args(png()), fakeEnv({ share }))).toBe('cancelled')
    expect(clicked).toEqual([])
  })

  it('asks for another tap when the gesture expired while rendering', async () => {
    const share = vi.fn().mockRejectedValue(domError('NotAllowedError'))
    expect(
      await deliverCard(args(Promise.resolve(png())), fakeEnv({ share })),
    ).toBe('retry')
    expect(clicked).toEqual([])
  })

  it('downloads when sharing fails for another reason', async () => {
    const share = vi.fn().mockRejectedValue(domError('DataError'))
    expect(await deliverCard(args(png()), fakeEnv({ share }))).toBe(
      'downloaded',
    )
    expect(clicked).toEqual(['curry.png'])
  })

  it('downloads on NotAllowedError even with a ready card (e.g. policy)', async () => {
    const share = vi.fn().mockRejectedValue(domError('NotAllowedError'))
    expect(await deliverCard(args(png()), fakeEnv({ share }))).toBe(
      'downloaded',
    )
  })
})

describe('deliverCard: copy mode', () => {
  const args = (blob: Blob | Promise<Blob>) => ({
    mode: 'copy' as const,
    blob,
    filename: 'curry.png',
    title: 'Curry',
  })

  it('writes a PNG ClipboardItem synchronously, with the blob as a promise', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    const blob = png()
    let resolve!: (b: Blob) => void
    const pending = new Promise<Blob>((r) => (resolve = r))
    const result = deliverCard(
      args(pending),
      fakeEnv({ clipboardWrite: write }),
    )
    // Called inside the click, before the card has finished rendering.
    expect(write).toHaveBeenCalledTimes(1)
    const item = write.mock.calls[0][0][0] as { items: Record<string, unknown> }
    expect(Object.keys(item.items)).toEqual(['image/png'])
    resolve(blob)
    expect(await item.items['image/png']).toBe(blob)
    expect(await result).toBe('copied')
  })

  it('retries with a finished Blob if promises are not accepted', async () => {
    const write = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('no promises'))
      .mockResolvedValueOnce(undefined)
    const blob = png()
    expect(
      await deliverCard(
        args(Promise.resolve(blob)),
        fakeEnv({ clipboardWrite: write }),
      ),
    ).toBe('copied')
    const second = write.mock.calls[1][0][0] as {
      items: Record<string, unknown>
    }
    expect(second.items['image/png']).toBe(blob)
  })

  it('downloads when the clipboard refuses', async () => {
    const write = vi.fn().mockRejectedValue(domError('NotAllowedError'))
    expect(
      await deliverCard(args(png()), fakeEnv({ clipboardWrite: write })),
    ).toBe('downloaded')
    expect(clicked).toEqual(['curry.png'])
  })

  it('downloads when there is no image clipboard', async () => {
    expect(
      await deliverCard(
        args(png()),
        fakeEnv({ clipboardWrite: vi.fn(), clipboardItem: false }),
      ),
    ).toBe('downloaded')
    expect(await deliverCard(args(png()), fakeEnv({}))).toBe('downloaded')
  })

  it('rejects (for an error message) when the card fails to render', async () => {
    // Like a real clipboard: waits for the item's data.
    const write = vi.fn((items: Array<unknown>) =>
      Promise.resolve(
        (items[0] as { items: Record<string, unknown> }).items['image/png'],
      ).then(() => undefined),
    )
    await expect(
      deliverCard(
        args(Promise.reject(new Error('canvas'))),
        fakeEnv({ clipboardWrite: write }),
      ),
    ).rejects.toThrow('canvas')
  })
})

describe('cardFilename', () => {
  it('slugs the title', () => {
    expect(cardFilename('Weeknight Ginger Chicken Stir-Fry')).toBe(
      'weeknight-ginger-chicken-stir-fry.png',
    )
    expect(cardFilename('Grandma’s Crème Brûlée!')).toBe(
      'grandma-s-creme-brulee.png',
    )
    expect(cardFilename('???')).toBe('recipe.png')
  })
})
