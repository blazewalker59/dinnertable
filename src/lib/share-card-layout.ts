// Lays out a recipe as a shareable card image: a pure function from recipe
// text (and a text measurer) to a list of drawing operations. No canvas or
// DOM here, so the layout is unit-testable; share-card-render.ts draws it.
//
// Units are CSS pixels at CARD_WIDTH; the renderer scales up (2x) for a
// crisp phone image. Height grows with the recipe — nothing is clipped or
// shrunk to fit.
import { joinDetail, parseIngredients, parseSteps } from './recipe-text'

export const CARD_WIDTH = 540
const PAD = 36
const CONTENT = CARD_WIDTH - PAD * 2
const COLUMN_GAP = 24
const PHOTO_HEIGHT = 280

// The app's palette (styles.css, ADR-0011).
export const COLORS = {
  cream: '#fdfbf6',
  ink: '#33302b',
  inkSoft: '#6f6a61',
  petal: '#f3d5da',
  petalWash: 'rgba(243, 213, 218, 0.4)',
  petalDeep: '#a24b58',
  petalAccent: '#c2626f',
  leaf: '#a9c0a9',
  leafDeep: '#4f6b4f',
  line: '#eae4d8',
} as const

const SANS = '"Nunito Sans", ui-sans-serif, system-ui, sans-serif'
const DISPLAY = 'Fraunces, Georgia, serif'

export const FONTS = {
  title: `600 34px ${DISPLAY}`,
  meta: `600 15px ${SANS}`,
  heading: `600 21px ${DISPLAY}`,
  subheading: `600 17px ${DISPLAY}`,
  body: `400 16px ${SANS}`,
  stepNumber: `600 20px ${DISPLAY}`,
  wordmark: `600 18px ${DISPLAY}`,
} as const
export type FontName = keyof typeof FONTS

/** Width of `text` in `font`, in CSS pixels (canvas measureText in the app). */
export type Measure = (text: string, font: FontName) => number

export type Op =
  | {
      kind: 'text'
      text: string
      /** Left edge, or right edge when align is 'right'. */
      x: number
      /** Vertical middle of the line box (canvas textBaseline 'middle'). */
      y: number
      font: FontName
      color: string
      align?: 'left' | 'right'
    }
  | {
      kind: 'rect'
      x: number
      y: number
      w: number
      h: number
      color: string
      radius?: number
    }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string }
  | {
      kind: 'line'
      x1: number
      y1: number
      x2: number
      y2: number
      color: string
    }
  /** The app's floral sprig, drawn in a 64×32 box at `scale`. */
  | { kind: 'sprig'; x: number; y: number; scale: number }
  /** The recipe photo, cover-cropped into this box. */
  | { kind: 'photo'; x: number; y: number; w: number; h: number }

export type CardRecipe = {
  title: string
  servings: string | null
  attribution: string | null
  ingredients: string | null
  instructions: string | null
  notes: string | null
}

export type CardLayout = {
  width: number
  height: number
  ops: Array<Op>
  /** Whether ingredients went into two columns. */
  ingredientColumns: 1 | 2
}

/**
 * Greedy word wrap. Hard newlines start new lines; runs of spaces collapse;
 * a word wider than the line is broken between characters rather than
 * overflowing.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): Array<string> {
  const out: Array<string> = []
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      out.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (measure(candidate) <= maxWidth) {
        line = candidate
        continue
      }
      if (line) out.push(line)
      line = ''
      if (measure(word) <= maxWidth) {
        line = word
        continue
      }
      // Too long for any line: split it across lines by character.
      let piece = ''
      for (const ch of Array.from(word)) {
        if (piece && measure(piece + ch) > maxWidth) {
          out.push(piece)
          piece = ch
        } else piece += ch
      }
      line = piece
    }
    out.push(line)
  }
  return out
}

/** Trims blank lines from both ends (notes keep their inner blank lines). */
function trimBlank(lines: Array<string>) {
  let a = 0
  let b = lines.length
  while (a < b && !lines[a].trim()) a++
  while (b > a && !lines[b - 1].trim()) b--
  return lines.slice(a, b)
}

const LH = {
  title: 40,
  meta: 22,
  body: 24,
  subheading: 26,
} as const

type Block = { height: number; draw: (x: number, y: number) => Array<Op> }

function ingredientBlocks(
  text: string,
  width: number,
  measure: Measure,
): Array<Block> {
  const BULLET = 18
  return parseIngredients(text).map((line, i) => {
    if (line.kind === 'heading') {
      const lines = wrapText(line.text, width, (s) => measure(s, 'subheading'))
      const top = i === 0 ? 0 : 10
      return {
        height: top + lines.length * LH.subheading + 2,
        draw: (x, y) =>
          lines.map((t, j) => ({
            kind: 'text' as const,
            text: t,
            x,
            y: y + top + j * LH.subheading + LH.subheading / 2,
            font: 'subheading' as const,
            color: COLORS.ink,
          })),
      }
    }
    const lines = wrapText(line.text, width - BULLET, (s) => measure(s, 'body'))
    return {
      height: lines.length * LH.body + 6,
      draw: (x, y) => [
        {
          kind: 'circle' as const,
          cx: x + 4,
          cy: y + LH.body / 2,
          r: 3.5,
          color: COLORS.leaf,
        },
        ...lines.map((t, j) => ({
          kind: 'text' as const,
          text: t,
          x: x + BULLET,
          y: y + j * LH.body + LH.body / 2,
          font: 'body' as const,
          color: COLORS.ink,
        })),
      ],
    }
  })
}

/**
 * Splits blocks into two columns at the point that makes the taller column
 * as short as possible. A sub-heading never ends a column (it moves over
 * with the items it introduces).
 */
export function splitColumns(
  heights: Array<number>,
  isHeading: Array<boolean> = [],
): number {
  const total = heights.reduce((a, b) => a + b, 0)
  let best = heights.length
  let bestMax = total
  let left = 0
  for (let i = 1; i < heights.length; i++) {
    left += heights[i - 1]
    if (isHeading[i - 1]) continue
    const tallest = Math.max(left, total - left)
    if (tallest < bestMax) {
      bestMax = tallest
      best = i
    }
  }
  return best
}

/** Ingredients only go two-up when there are many and they're short. */
function shouldUseTwoColumns(
  text: string,
  columnWidth: number,
  measure: Measure,
): boolean {
  const lines = parseIngredients(text)
  const items = lines.filter((l) => l.kind === 'item')
  if (items.length < 10) return false
  // Mostly one-liners at column width; long ones read badly squeezed.
  const wrapped = items.filter(
    (l) =>
      wrapText(l.text, columnWidth - 18, (s) => measure(s, 'body')).length > 1,
  )
  return wrapped.length <= items.length * 0.25
}

/** "From Mama"; an attribution that already says "From …" is left alone. */
export function attributionLabel(attribution: string | null): string | null {
  const a = attribution?.trim()
  if (!a) return null
  return /^from\b/i.test(a) ? a : `From ${a}`
}

/**
 * A bare count ("4", "3–4 (one thigh per person)") reads as "Serves …" on
 * its own; anything worded ("2 servings", "Makes 2 dozen") stays as is.
 */
export function servingsLabel(servings: string | null): string | null {
  const s = servings?.trim()
  if (!s) return null
  return /^\d+(\s*[–-]\s*\d+)?(\s*\(.*\))?$/.test(s) ? `Serves ${s}` : s
}

export function layoutCard(
  recipe: CardRecipe,
  measure: Measure,
  options: { photo?: boolean } = {},
): CardLayout {
  const ops: Array<Op> = [
    // Background is filled by the renderer at the final height.
  ]
  let y = 0
  if (options.photo) {
    ops.push({ kind: 'photo', x: 0, y: 0, w: CARD_WIDTH, h: PHOTO_HEIGHT })
    y = PHOTO_HEIGHT + 30
  } else {
    // No photo: a soft rose band and a large sprig as the header.
    ops.push({
      kind: 'rect',
      x: 0,
      y: 0,
      w: CARD_WIDTH,
      h: 8,
      color: COLORS.petal,
    })
    // Sits above the title's first line, never beside it.
    ops.push({ kind: 'sprig', x: CARD_WIDTH - PAD - 80, y: 22, scale: 1.25 })
    y = 72
  }

  // Title and the one-line detail under it.
  for (const line of wrapText(recipe.title.trim(), CONTENT, (s) =>
    measure(s, 'title'),
  )) {
    ops.push({
      kind: 'text',
      text: line,
      x: PAD,
      y: y + LH.title / 2,
      font: 'title',
      color: COLORS.ink,
    })
    y += LH.title
  }
  const detail = joinDetail([
    attributionLabel(recipe.attribution),
    servingsLabel(recipe.servings),
  ])
  if (detail) {
    y += 6
    for (const line of wrapText(detail, CONTENT, (s) => measure(s, 'meta'))) {
      ops.push({
        kind: 'text',
        text: line,
        x: PAD,
        y: y + LH.meta / 2,
        font: 'meta',
        color: COLORS.inkSoft,
      })
      y += LH.meta
    }
  }

  const heading = (label: string, tone: 'leaf' | 'petal') => {
    y += 30
    ops.push({ kind: 'sprig', x: PAD, y: y + 6, scale: 0.375 })
    ops.push({
      kind: 'text',
      text: label,
      x: PAD + 32,
      y: y + 14,
      font: 'heading',
      color: tone === 'petal' ? COLORS.petalDeep : COLORS.leafDeep,
    })
    y += 34
    ops.push({
      kind: 'line',
      x1: PAD,
      y1: y,
      x2: CARD_WIDTH - PAD,
      y2: y,
      color: COLORS.line,
    })
    y += 14
  }

  let ingredientColumns: 1 | 2 = 1
  const ingredients = recipe.ingredients?.trim()
  if (ingredients && parseIngredients(ingredients).length) {
    heading('Ingredients', 'leaf')
    const colWidth = (CONTENT - COLUMN_GAP) / 2
    if (shouldUseTwoColumns(ingredients, colWidth, measure)) {
      ingredientColumns = 2
      const blocks = ingredientBlocks(ingredients, colWidth, measure)
      const kinds = parseIngredients(ingredients).map(
        (l) => l.kind === 'heading',
      )
      const at = splitColumns(
        blocks.map((b) => b.height),
        kinds,
      )
      let leftY = y
      let rightY = y
      blocks.forEach((b, i) => {
        if (i < at) {
          ops.push(...b.draw(PAD, leftY))
          leftY += b.height
        } else {
          ops.push(...b.draw(PAD + colWidth + COLUMN_GAP, rightY))
          rightY += b.height
        }
      })
      y = Math.max(leftY, rightY)
    } else {
      for (const b of ingredientBlocks(ingredients, CONTENT, measure)) {
        ops.push(...b.draw(PAD, y))
        y += b.height
      }
    }
  }

  const steps = parseSteps(recipe.instructions)
  if (steps.length) {
    heading('Instructions', 'leaf')
    const NUM = 28
    const GAP = 12
    steps.forEach((step, i) => {
      if (i > 0) y += 14
      ops.push({
        kind: 'text',
        text: String(i + 1),
        x: PAD + NUM,
        y: y + LH.body / 2,
        font: 'stepNumber',
        color: COLORS.leafDeep,
        align: 'right',
      })
      for (const line of wrapText(step, CONTENT - NUM - GAP, (s) =>
        measure(s, 'body'),
      )) {
        ops.push({
          kind: 'text',
          text: line,
          x: PAD + NUM + GAP,
          y: y + LH.body / 2,
          font: 'body',
          color: COLORS.ink,
        })
        y += LH.body
      }
    })
  }

  const notes = recipe.notes?.trim()
  if (notes) {
    heading('Notes', 'petal')
    const INSET = 18
    const lines = trimBlank(
      wrapText(notes, CONTENT - INSET * 2, (s) => measure(s, 'body')),
    )
    const boxTop = y + 2
    const boxH = INSET * 2 + lines.length * LH.body
    ops.push({
      kind: 'rect',
      x: PAD,
      y: boxTop,
      w: CONTENT,
      h: boxH,
      color: COLORS.petalWash,
      radius: 16,
    })
    lines.forEach((line, j) => {
      if (line)
        ops.push({
          kind: 'text',
          text: line,
          x: PAD + INSET,
          y: boxTop + INSET + j * LH.body + LH.body / 2,
          font: 'body',
          color: COLORS.ink,
        })
    })
    y = boxTop + boxH
  }

  // Footer: the wordmark, like the app header.
  y += 34
  ops.push({
    kind: 'line',
    x1: PAD,
    y1: y,
    x2: CARD_WIDTH - PAD,
    y2: y,
    color: COLORS.line,
  })
  y += 18
  const markWidth = measure('dinnertable', 'wordmark')
  const markLeft = (CARD_WIDTH - (32 + 8 + markWidth)) / 2
  ops.push({ kind: 'sprig', x: markLeft, y: y + 4, scale: 0.5 })
  ops.push({
    kind: 'text',
    text: 'dinnertable',
    x: markLeft + 40,
    y: y + 12,
    font: 'wordmark',
    color: COLORS.ink,
  })
  y += 24 + 26

  return { width: CARD_WIDTH, height: Math.ceil(y), ops, ingredientColumns }
}

/** iOS Safari refuses canvases over ~16.7M pixels; stay under it. */
export const MAX_CANVAS_PIXELS = 16_000_000

/**
 * Pixel ratio for the final image: `preferred` (2x), lowered only when a
 * very long card would exceed the canvas size limit.
 */
export function cardScale(
  width: number,
  height: number,
  preferred = 2,
): number {
  const fit = Math.sqrt(MAX_CANVAS_PIXELS / (width * height))
  return Math.min(preferred, Math.floor(fit * 100) / 100)
}
