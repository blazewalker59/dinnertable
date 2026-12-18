// Draws a recipe card (share-card-layout.ts) onto a canvas and encodes it as
// a PNG. Runs in the browser only: the recipe is already on the page and the
// photo is same-origin (/img, ADR-0004), so nothing new is exposed and the
// canvas isn't tainted.
import { COLORS, FONTS, cardScale, layoutCard } from './share-card-layout'
import type { CardLayout, CardRecipe, FontName, Op } from './share-card-layout'

// The app's sprig (components/Sprig.tsx), as canvas paths in a 64×32 box.
const SPRIG_STEM = 'M4 28 C 20 24, 44 20, 60 6'
const SPRIG_LEAVES = [
  'M18 25 C 16 19, 20 15, 25 14 C 25 20, 23 24, 18 25 Z',
  'M34 20 C 31 15, 34 10, 39 8 C 40 14, 39 18, 34 20 Z',
]

const FONT_WAIT_MS = 3000

/**
 * Makes sure the web fonts (loaded by the page's <link>s) are ready, including
 * the unicode-range subsets this recipe's characters need (½, –, é). Canvas
 * silently falls back to Georgia/system fonts otherwise. Gives up after a
 * few seconds rather than never producing a card.
 */
async function loadFonts(sample: string) {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  const text = sample || 'Aa'
  const loads = Promise.all(
    Object.values(FONTS).map((f) =>
      document.fonts.load(f, text).catch(() => []),
    ),
  ).then(() => document.fonts.ready)
  await Promise.race([
    loads,
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ])
}

/** Fetches a same-origin image (the session cookie authorizes /img). */
async function loadPhoto(src: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(src, { credentials: 'same-origin' })
    if (!res.ok) return null
    return await createImageBitmap(await res.blob())
  } catch {
    return null
  }
}

function drawSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.strokeStyle = COLORS.leafDeep
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.stroke(new Path2D(SPRIG_STEM))
  ctx.fillStyle = COLORS.leaf
  for (const leaf of SPRIG_LEAVES) ctx.fill(new Path2D(leaf))
  ctx.fillStyle = COLORS.petal
  ctx.beginPath()
  ctx.arc(58, 6, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = COLORS.petalAccent
  ctx.beginPath()
  ctx.arc(58, 6, 1.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  photo: ImageBitmap,
  op: Extract<Op, { kind: 'photo' }>,
) {
  // Cover-crop, centred.
  const scale = Math.max(op.w / photo.width, op.h / photo.height)
  const sw = op.w / scale
  const sh = op.h / scale
  ctx.drawImage(
    photo,
    (photo.width - sw) / 2,
    (photo.height - sh) / 2,
    sw,
    sh,
    op.x,
    op.y,
    op.w,
    op.h,
  )
}

export function drawCard(
  ctx: CanvasRenderingContext2D,
  layout: CardLayout,
  photo: ImageBitmap | null,
) {
  ctx.fillStyle = COLORS.cream
  ctx.fillRect(0, 0, layout.width, layout.height)
  ctx.textBaseline = 'middle'
  for (const op of layout.ops) {
    switch (op.kind) {
      case 'text':
        ctx.font = FONTS[op.font]
        ctx.fillStyle = op.color
        ctx.textAlign = op.align ?? 'left'
        ctx.fillText(op.text, op.x, op.y)
        break
      case 'rect':
        ctx.fillStyle = op.color
        ctx.beginPath()
        if (op.radius) ctx.roundRect(op.x, op.y, op.w, op.h, op.radius)
        else ctx.rect(op.x, op.y, op.w, op.h)
        ctx.fill()
        break
      case 'circle':
        ctx.fillStyle = op.color
        ctx.beginPath()
        ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2)
        ctx.fill()
        break
      case 'line':
        ctx.strokeStyle = op.color
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(op.x1, op.y1)
        ctx.lineTo(op.x2, op.y2)
        ctx.stroke()
        break
      case 'sprig':
        drawSprig(ctx, op.x, op.y, op.scale)
        break
      case 'photo':
        if (photo) drawPhoto(ctx, photo, op)
        break
    }
  }
}

/** Renders the recipe card and resolves to a PNG blob. */
export async function renderCardPng(
  recipe: CardRecipe,
  options: { photoSrc?: string | null } = {},
): Promise<Blob> {
  const sample = [
    recipe.title,
    recipe.attribution,
    recipe.servings,
    recipe.ingredients,
    recipe.instructions,
    recipe.notes,
    'IngredientsInstructionsNotesServesFromdinnertable0123456789',
  ].join(' ')
  const [photo] = await Promise.all([
    options.photoSrc ? loadPhoto(options.photoSrc) : Promise.resolve(null),
    loadFonts(sample),
  ])

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const measure = (text: string, font: FontName) => {
    ctx.font = FONTS[font]
    return ctx.measureText(text).width
  }
  const layout = layoutCard(recipe, measure, { photo: !!photo })
  const scale = cardScale(layout.width, layout.height)
  canvas.width = Math.round(layout.width * scale)
  canvas.height = Math.round(layout.height * scale)
  ctx.scale(scale, scale)
  drawCard(ctx, layout, photo)
  photo?.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  // Release the backing store now; iOS caps total canvas memory per page.
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('Could not make the image')
  return blob
}
