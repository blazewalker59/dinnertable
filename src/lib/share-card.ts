// Hands a recipe card image to the user: the native share sheet on phones
// (Messages, etc.), the clipboard on desktops, a download as the last resort.
//
// iOS Safari only opens the share sheet or writes the clipboard during a
// user gesture, and the gesture doesn't survive a slow await. So:
// - share mode pre-renders the card before the tap, and the tap calls
//   navigator.share() straight away with the finished file;
// - copy mode passes the *promise* of the PNG to ClipboardItem, so
//   clipboard.write() is called synchronously inside the click.

export type ShareMode = 'share' | 'copy'
export type ShareOutcome =
  /** Handed to the share sheet. */
  | 'shared'
  /** The user closed the share sheet: say nothing. */
  | 'cancelled'
  /** On the clipboard. */
  | 'copied'
  /** Saved as a file. */
  | 'downloaded'
  /** The browser wanted a fresh tap (the card wasn't ready in time). */
  | 'retry'

type Env = {
  navigator: Navigator
  window: Window & typeof globalThis
}

const defaultEnv = (): Env => ({ navigator, window })

/** Whether this browser can put an image file in the share sheet. */
export function canShareFiles(env: Env = defaultEnv()): boolean {
  const nav = env.navigator
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function')
    return false
  try {
    const probe = new File([new Uint8Array(1)], 'card.png', {
      type: 'image/png',
    })
    return nav.canShare({ files: [probe] })
  } catch {
    return false
  }
}

/**
 * Phones and tablets share; computers copy. (Mac Safari and Windows Chrome
 * can share files too, but pasting into a message is the desktop habit.)
 */
export function pickShareMode(env: Env = defaultEnv()): ShareMode {
  const touch = env.window.matchMedia?.('(pointer: coarse)').matches ?? false
  return touch && canShareFiles(env) ? 'share' : 'copy'
}

function errorName(e: unknown) {
  return e && typeof e === 'object' && 'name' in e ? String(e.name) : ''
}

/** Saves the blob as a file via a temporary download link. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** A file-system-safe name from the recipe title. */
export function cardFilename(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${slug || 'recipe'}.png`
}

/**
 * Delivers the card. Call it directly from the click handler, without
 * awaiting anything first. `blob` should already be a Blob in share mode
 * (pre-rendered); in copy mode a promise is fine.
 */
export async function deliverCard(
  {
    mode,
    blob,
    filename,
    title,
  }: {
    mode: ShareMode
    blob: Blob | Promise<Blob>
    filename: string
    title: string
  },
  env: Env = defaultEnv(),
): Promise<ShareOutcome> {
  if (mode === 'share') {
    const ready = blob instanceof Blob
    // No await before share() when the card is ready, not even a microtask.
    const file = new File([ready ? blob : await blob], filename, {
      type: 'image/png',
    })
    try {
      await env.navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      const name = errorName(e)
      if (name === 'AbortError') return 'cancelled'
      // Lost the gesture while the card was still rendering: the card is
      // ready now, so one more tap will share it.
      if (name === 'NotAllowedError' && !ready) return 'retry'
      downloadBlob(file, filename)
      return 'downloaded'
    }
  }

  const { navigator: nav, window: win } = env
  if (typeof win.ClipboardItem === 'function' && nav.clipboard?.write) {
    try {
      // Synchronous up to write(): the promise inside keeps the gesture.
      await nav.clipboard.write([
        new win.ClipboardItem({ 'image/png': Promise.resolve(blob) }),
      ])
      return 'copied'
    } catch {
      // Some browsers only take a finished Blob.
      try {
        const done = await blob
        await nav.clipboard.write([
          new win.ClipboardItem({ 'image/png': done }),
        ])
        return 'copied'
      } catch {
        // fall through to download
      }
    }
  }
  downloadBlob(await blob, filename)
  return 'downloaded'
}
