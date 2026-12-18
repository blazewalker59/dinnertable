// "Share" on the recipe page: turns the recipe into a card image a member
// can text to someone without an account. The image is made in the browser;
// recipes stay private (no public link or endpoint).
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cardFilename,
  deliverCard,
  downloadBlob,
  pickShareMode,
} from '../lib/share-card'
import { renderCardPng } from '../lib/share-card-render'
import type { ShareMode, ShareOutcome } from '../lib/share-card'
import type { CardRecipe } from '../lib/share-card-layout'

type Card = { key: string; promise: Promise<Blob>; blob?: Blob }
type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; outcome: ShareOutcome }
  | { kind: 'error' }

const MESSAGES: Partial<Record<ShareOutcome | 'error', string>> = {
  copied: 'Recipe card copied. Paste it into a message.',
  downloaded: 'Recipe card saved as an image.',
  retry: 'Your recipe card is ready. Tap Share again to send it.',
  error: 'Couldn’t make the recipe card. Please try again.',
}

/** Runs `fn` when the browser is idle (soon, either way). */
function whenIdle(fn: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(fn, { timeout: 2000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(fn, 600)
  return () => clearTimeout(id)
}

export function ShareCardButton({
  recipe,
  photoSrc,
}: {
  recipe: CardRecipe
  /** Same-origin URL of the recipe's first photo, if it has one. */
  photoSrc?: string | null
}) {
  const [mode, setMode] = useState<ShareMode>('copy')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const card = useRef<Card | null>(null)
  const clearTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const key = JSON.stringify([recipe, photoSrc ?? null])

  // One render per version of the recipe; a failed render is retried.
  const ensureCard = useCallback((): Card => {
    if (card.current?.key === key) return card.current
    const next: Card = {
      key,
      promise: renderCardPng(recipe, { photoSrc }),
    }
    next.promise.then(
      (blob) => {
        next.blob = blob
      },
      () => {
        if (card.current === next) card.current = null
      },
    )
    card.current = next
    return next
    // `key` covers recipe and photoSrc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => setMode(pickShareMode()), [])

  // The share sheet needs the finished file at tap time (see share-card.ts),
  // so phones render the card ahead, once the page has settled.
  useEffect(() => {
    if (mode !== 'share') return
    return whenIdle(() => {
      ensureCard().promise.catch(() => {})
    })
  }, [mode, ensureCard])

  useEffect(() => () => clearTimeout(clearTimer.current), [])

  function show(next: Status) {
    setStatus(next)
    clearTimeout(clearTimer.current)
    const lingers =
      next.kind === 'error' ||
      (next.kind === 'done' && next.outcome !== 'retry')
    if (lingers)
      clearTimer.current = setTimeout(() => setStatus({ kind: 'idle' }), 6000)
  }

  function share() {
    if (status.kind === 'busy') return
    const c = ensureCard()
    if (!c.blob) show({ kind: 'busy' })
    // No await before deliverCard: it must start inside this click.
    deliverCard({
      mode,
      blob: c.blob ?? c.promise,
      filename: cardFilename(recipe.title),
      title: recipe.title,
    }).then(
      (outcome) =>
        show(
          outcome === 'shared' || outcome === 'cancelled'
            ? { kind: 'idle' }
            : { kind: 'done', outcome },
        ),
      (error: unknown) => {
        console.error('share card failed', error)
        show({ kind: 'error' })
      },
    )
  }

  async function download() {
    try {
      const blob = await ensureCard().promise
      downloadBlob(blob, cardFilename(recipe.title))
      show({ kind: 'done', outcome: 'downloaded' })
    } catch {
      show({ kind: 'error' })
    }
  }

  const busy = status.kind === 'busy'
  const message =
    status.kind === 'error'
      ? MESSAGES.error
      : status.kind === 'done'
        ? MESSAGES[status.outcome]
        : undefined

  return (
    <>
      <button
        type="button"
        onClick={share}
        aria-busy={busy}
        aria-label="Share recipe as an image"
        title={
          mode === 'share'
            ? 'Share this recipe as an image'
            : 'Copy this recipe as an image'
        }
        className="link px-2"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden>
          <path
            d="M10 12.5V2.5M6.5 6 10 2.5 13.5 6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 9H5.5a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 14.5 9h-1"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        {busy ? 'Preparing…' : 'Share'}
      </button>
      {/* Always mounted so screen readers announce changes. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
      >
        {message && (
          <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-lg">
            <span>{message}</span>
            {status.kind === 'done' && status.outcome === 'copied' && (
              <button
                type="button"
                onClick={download}
                className="min-h-11 shrink-0 text-leaf underline underline-offset-2 hover:text-white"
              >
                Download
              </button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
