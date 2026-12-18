import { describe, expect, it } from 'vitest'
import { gen, property } from '@anomaly/tear/pbt'
import { propTest } from '@anomaly/tear/pbt/vitest'
import {
  longRecipe,
  shortRecipe,
  typicalRecipe,
} from '@test/share-card-fixtures'
import type { FontName, Measure, Op } from '@/lib/share-card-layout'
import {
  CARD_WIDTH,
  FONTS,
  MAX_CANVAS_PIXELS,
  attributionLabel,
  cardScale,
  layoutCard,
  servingsLabel,
  splitColumns,
  wrapText,
} from '@/lib/share-card-layout'
import { parseIngredients, parseSteps } from '@/lib/recipe-text'

// A deterministic stand-in for canvas measureText: each character is
// 0.55em wide at the font's pixel size.
const sizeOf = (font: FontName) => Number(/(\d+)px/.exec(FONTS[font])![1])
const measure: Measure = (text, font) =>
  Array.from(text).length * sizeOf(font) * 0.55
const perChar = (s: string) => Array.from(s).length * 10

const texts = (ops: Array<Op>) =>
  ops.flatMap((o) => (o.kind === 'text' ? [o] : []))

describe('wrapText', () => {
  const wordish = gen.constantFrom(
    'a',
    'chicken',
    '½',
    '3–4',
    'supercalifragilisticexpialidocious',
    'https://example.com/long/path/no/spaces',
  )
  const paragraph = gen
    .array(wordish, { minLength: 0, maxLength: 8 })
    .map((ws) => ws.join(' '))

  propTest(
    'no line is wider than the limit, and no text is lost or reordered',
    property(
      gen.array(paragraph, { minLength: 1, maxLength: 3 }),
      gen.constantFrom(40, 120, 300),
      (paragraphs, width, cx) => {
        const text = paragraphs.join('\n')
        const lines = wrapText(text, width, perChar)
        cx.collect(lines.length > paragraphs.length ? 'wrapped' : 'fits')
        for (const l of lines)
          expect(perChar(l), 'fits-width').toBeLessThanOrEqual(width)
        expect(lines.join('').replace(/\s/g, ''), 'all-text-kept').toBe(
          text.replace(/\s/g, ''),
        )
        expect(lines.length, 'hard-breaks-kept').toBeGreaterThanOrEqual(
          paragraphs.length,
        )
      },
    ),
  )

  it('wraps greedily at spaces', () => {
    expect(wrapText('one two three four', 100, perChar)).toEqual([
      'one two',
      'three four',
    ])
  })

  it('breaks a word too long for any line between characters', () => {
    expect(wrapText('abcdefghij', 40, perChar)).toEqual(['abcd', 'efgh', 'ij'])
  })

  it('keeps hard newlines and blank lines', () => {
    expect(wrapText('a\n\nb', 100, perChar)).toEqual(['a', '', 'b'])
  })
})

describe('splitColumns', () => {
  propTest(
    'picks the split that makes the taller column shortest',
    property(
      gen.array(gen.int(1, 80), { minLength: 2, maxLength: 20 }),
      (heights) => {
        const at = splitColumns(heights)
        const total = heights.reduce((a, b) => a + b, 0)
        const left = heights.slice(0, at).reduce((a, b) => a + b, 0)
        const tallest = Math.max(left, total - left)
        for (let i = 1; i < heights.length; i++) {
          const l = heights.slice(0, i).reduce((a, b) => a + b, 0)
          expect(tallest, 'optimal').toBeLessThanOrEqual(Math.max(l, total - l))
        }
      },
    ),
  )

  it('never leaves a sub-heading at the bottom of the left column', () => {
    // Even split would be after index 2 (a heading); it moves.
    expect(
      splitColumns([10, 10, 10, 10, 10, 10], [false, false, true, false]),
    ).not.toBe(3)
  })
})

describe('attributionLabel', () => {
  it('prefixes "From" unless the attribution already has it', () => {
    expect(attributionLabel('Mama')).toBe('From Mama')
    expect(attributionLabel('From a magazine, 2000')).toBe(
      'From a magazine, 2000',
    )
    expect(attributionLabel('Fromage Monthly')).toBe('From Fromage Monthly')
    expect(attributionLabel(' ')).toBeNull()
  })
})

describe('servingsLabel', () => {
  it('reads bare counts as "Serves …" and leaves worded yields alone', () => {
    expect(servingsLabel('4')).toBe('Serves 4')
    expect(servingsLabel('3–4 (one thigh per person)')).toBe(
      'Serves 3–4 (one thigh per person)',
    )
    expect(servingsLabel('2 servings')).toBe('2 servings')
    expect(servingsLabel('Makes 2 dozen')).toBe('Makes 2 dozen')
    expect(servingsLabel('  ')).toBeNull()
    expect(servingsLabel(null)).toBeNull()
  })
})

describe('layoutCard', () => {
  const fixtures = [shortRecipe, typicalRecipe, longRecipe]

  it.each(fixtures.map((r) => [r.title, r] as const))(
    '%s: everything fits inside the card, nothing clipped',
    (_, recipe) => {
      const layout = layoutCard(recipe, measure)
      expect(layout.width).toBe(CARD_WIDTH)
      for (const op of layout.ops) {
        if (op.kind === 'text') {
          const w = measure(op.text, op.font)
          const left = op.align === 'right' ? op.x - w : op.x
          expect(left).toBeGreaterThanOrEqual(0)
          expect(left + w).toBeLessThanOrEqual(CARD_WIDTH - 30)
          expect(op.y).toBeLessThan(layout.height)
        }
        if (op.kind === 'rect')
          expect(op.y + op.h).toBeLessThanOrEqual(layout.height)
      }
    },
  )

  it('shows title, detail, every ingredient, numbered steps and notes', () => {
    const layout = layoutCard(typicalRecipe, measure)
    const all = texts(layout.ops)
      .map((t) => t.text)
      .join(' ')
    expect(all).toContain('Weeknight Ginger Chicken Stir-Fry')
    expect(all).toContain('From Sam · Serves 3–4 (about one breast per person)')
    expect(all).toContain('Ingredients')
    expect(all).toContain('Instructions')
    expect(all).toContain('Notes')
    expect(all).toContain('dinnertable')
    // Every word of the recipe made it onto the card.
    const words = (s: string) => s.split(/\s+/).filter(Boolean)
    const onCard = new Set(words(all))
    for (const field of [
      typicalRecipe.ingredients,
      typicalRecipe.instructions,
      typicalRecipe.notes,
    ])
      for (const w of words(field!)) expect(onCard).toContain(w)
    const numbers = texts(layout.ops)
      .filter((t) => t.font === 'stepNumber')
      .map((t) => t.text)
    expect(numbers).toEqual(
      parseSteps(typicalRecipe.instructions).map((_, i) => String(i + 1)),
    )
  })

  it('grows with the recipe instead of shrinking the text', () => {
    const short = layoutCard(shortRecipe, measure)
    const long = layoutCard(longRecipe, measure)
    expect(long.height).toBeGreaterThan(short.height * 3)
    // Body text is one fixed size (16px) at any length; the card scale
    // stays 2x well past this recipe's height.
    expect(cardScale(long.width, long.height)).toBe(2)
  })

  it('puts long, short-lined ingredient lists in two columns', () => {
    expect(layoutCard(longRecipe, measure).ingredientColumns).toBe(2)
    expect(layoutCard(typicalRecipe, measure).ingredientColumns).toBe(1)
    expect(layoutCard(shortRecipe, measure).ingredientColumns).toBe(1)
  })

  it('keeps every ingredient (and sub-heading) when using two columns', () => {
    const layout = layoutCard(longRecipe, measure)
    const all = texts(layout.ops)
      .map((t) => t.text)
      .join(' ')
    for (const line of parseIngredients(longRecipe.ingredients))
      for (const w of line.text.split(/\s+/)) expect(all).toContain(w)
  })

  it('leaves out sections the recipe has no text for', () => {
    const layout = layoutCard(
      {
        title: 'Just a title',
        servings: null,
        attribution: null,
        ingredients: '  ',
        instructions: null,
        notes: '',
      },
      measure,
    )
    const all = texts(layout.ops).map((t) => t.text)
    expect(all).toEqual(['Just a title', 'dinnertable'])
  })

  it('keeps the header sprig clear of the title', () => {
    const layout = layoutCard(longRecipe, measure)
    const sprig = layout.ops.find((o) => o.kind === 'sprig')!
    const firstTitle = texts(layout.ops).find((t) => t.font === 'title')!
    expect(
      sprig.y + 32 * (sprig as { scale: number }).scale,
    ).toBeLessThanOrEqual(firstTitle.y - 34 / 2)
  })

  it('uses a photo header when there is a photo', () => {
    const withPhoto = layoutCard(typicalRecipe, measure, { photo: true })
    const without = layoutCard(typicalRecipe, measure)
    expect(withPhoto.ops.some((o) => o.kind === 'photo')).toBe(true)
    expect(without.ops.some((o) => o.kind === 'photo')).toBe(false)
  })
})

describe('cardScale', () => {
  it('is 2x for normal cards', () => {
    expect(cardScale(CARD_WIDTH, 2000)).toBe(2)
  })

  it('lowers the ratio only as far as the canvas limit needs', () => {
    const scale = cardScale(CARD_WIDTH, 20_000)
    expect(scale).toBeLessThan(2)
    expect(CARD_WIDTH * scale * 20_000 * scale).toBeLessThanOrEqual(
      MAX_CANVAS_PIXELS,
    )
    expect(scale).toBeGreaterThan(1)
  })
})
