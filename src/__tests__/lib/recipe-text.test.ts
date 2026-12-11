import { describe, expect, it } from 'vitest'
import { gen, property } from '@anomaly/tear/pbt'
import { propTest } from '@anomaly/tear/pbt/vitest'
import { joinDetail, parseIngredients, parseSteps } from '@/lib/recipe-text'

// Messy free text the way the family types it: words, quantities that look
// like numbering, numbering, bullets, colons, and every kind of line break.
const messy = gen.stringOf(
  gen.constantFrom(
    'Mix',
    'bake',
    '1.5 cups',
    '1-2 min',
    '1. ',
    '2) ',
    'Step 3: ',
    '- ',
    '* ',
    '• ',
    ':',
    ' ',
    '\t',
    ' ',
    '\n',
    '\n\n',
    '\r\n',
    '\r',
  ),
  { maxLength: 12 },
)

// One step or ingredient as typed: words with inner spaces, no line breaks,
// numbering or bullets of its own.
const word = gen.constantFrom('Mix', 'bake', 'the', '2', 'cups', 'flour.', '½')
const line = gen
  .array(word, { minLength: 1, maxLength: 4 })
  .map((ws) => ws.join(' '))

/** Non-whitespace characters, in order. */
const ink = (s: string) => s.replace(/\s+/g, '')

function isSubsequence(small: string, big: string) {
  let i = 0
  for (const ch of big) if (ch === small[i]) i++
  return i === small.length
}

describe('joinDetail', () => {
  propTest(
    'joinDetail joins the non-blank parts in order, capitalizing the first',
    property(
      gen.array(
        gen.option(gen.constantFrom('', '  ', '4 servings', 'by mama', ' x ')),
        {
          maxLength: 5,
        },
      ),
      (parts, cx) => {
        const kept = parts.map((p) => p?.trim()).filter((p): p is string => !!p)
        cx.collect(kept.length === 0 ? 'nothing left' : `${kept.length} kept`)
        const out = joinDetail(parts)
        if (kept.length === 0) {
          expect(out, 'null-when-empty').toBeNull()
          return
        }
        const back = out!.split(' · ')
        expect(back.length, 'one-piece-per-part').toBe(kept.length)
        expect(back[0], 'first-capitalized').toBe(
          kept[0][0].toUpperCase() + kept[0].slice(1),
        )
        expect(back.slice(1), 'rest-unchanged').toEqual(kept.slice(1))
      },
    ),
  )
})

describe('parseSteps', () => {
  propTest(
    'parseSteps never throws, never yields a blank step, and keeps text in order',
    property(messy, (text, cx) => {
      const steps = parseSteps(text)
      cx.collect(steps.length === 0 ? 'no steps' : 'steps')
      for (const s of steps) {
        expect(s.trim(), 'no-blank-step').not.toBe('')
        expect(s, 'trimmed').toBe(s.trim())
        expect(s, 'no-line-breaks').not.toMatch(/[\r\n]/)
      }
      expect(isSubsequence(ink(steps.join('')), ink(text)), 'in-order').toBe(
        true,
      )
    }),
  )

  propTest(
    'parseSteps round-trips steps written one per line or one per paragraph',
    property(
      gen.array(line, { minLength: 1, maxLength: 5 }),
      gen.constantFrom('\n', '\n\n', '\r\n', '\r\n\r\n'),
      (steps, sep, cx) => {
        cx.collect(sep.length > 2 || sep === '\n\n' ? 'paragraphs' : 'lines')
        expect(parseSteps(steps.join(sep)), 'round-trip').toEqual(steps)
      },
    ),
  )

  it('keeps quantities that only look like numbering', () => {
    expect(parseSteps('1.5 cups milk go in\n1-2 minutes more')).toEqual([
      '1.5 cups milk go in',
      '1-2 minutes more',
    ])
  })

  it('drops existing numbering and bullets', () => {
    expect(
      parseSteps('1. Mix\n2) Pour\nStep 3: Bake\n- Cool\n• Serve'),
    ).toEqual(['Mix', 'Pour', 'Bake', 'Cool', 'Serve'])
  })
})

describe('parseIngredients', () => {
  propTest(
    'parseIngredients never throws, never yields blank lines, and keeps text in order',
    property(messy, (text, cx) => {
      const lines = parseIngredients(text)
      cx.collect(
        lines.some((l) => l.kind === 'heading') ? 'has heading' : 'items only',
      )
      for (const l of lines) {
        expect(l.text, 'no-blank-line').not.toBe('')
        expect(l.text, 'trimmed').toBe(l.text.trim())
        expect(l.text, 'no-line-breaks').not.toMatch(/[\r\n]/)
      }
      const all = lines.map((l) => l.text).join('')
      expect(isSubsequence(ink(all), ink(text)), 'in-order').toBe(true)
    }),
  )

  propTest(
    'parseIngredients round-trips items and "Heading:" lines',
    property(
      gen.array(gen.record({ heading: gen.bool(0.25), text: line }), {
        minLength: 1,
        maxLength: 6,
      }),
      (rows, cx) => {
        cx.collect(rows.some((r) => r.heading) ? 'with headings' : 'items only')
        const text = rows
          .map((r) => (r.heading ? `${r.text}:` : r.text))
          .join('\n')
        expect(parseIngredients(text), 'round-trip').toEqual(
          rows.map((r) => ({
            kind: r.heading ? 'heading' : 'item',
            text: r.text,
          })),
        )
      },
    ),
  )
})
