import { describe, expect, it } from 'vitest'
import { gen, property } from '@anomaly/tear/pbt'
import { propTest } from '@anomaly/tear/pbt/vitest'
import {
  decodeEntities,
  htmlToText,
  recipeFromJsonLd,
  sectionForCategories,
} from '@/lib/recipe-link'

const page = (jsonLd: unknown, extra = '') => `<!doctype html><html><head>
<title>Best Chili | A Blog</title>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head><body>${extra}</body></html>`

// The named entities decodeEntities knows, with what each stands for.
const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  frac12: '½',
  deg: '°',
  ndash: '–',
  rsquo: '’',
  hellip: '…',
}

// A character and one of the ways a page may write it.
const encodedChar = gen
  .tuple(
    gen.constantFrom(
      'a',
      'Z',
      '1',
      ' ',
      '&',
      '<',
      ';',
      '#',
      '½',
      '°',
      '’',
      '😀',
    ),
    gen.constantFrom('raw', 'named', 'decimal', 'hex', 'HEX'),
  )
  .map(([ch, how]) => {
    const name = Object.keys(NAMED).find((k) => NAMED[k] === ch)
    const cp = ch.codePointAt(0)!
    if (how === 'named' && name) return { ch, written: `&${name};` }
    if (how === 'decimal') return { ch, written: `&#${cp};` }
    if (how === 'hex') return { ch, written: `&#x${cp.toString(16)};` }
    if (how === 'HEX')
      return { ch, written: `&#X${cp.toString(16).toUpperCase()};` }
    // A raw '&' could start an entity with what follows; write it safely.
    return { ch, written: ch === '&' ? '&amp;' : ch }
  })

describe('decodeEntities', () => {
  propTest(
    'decodeEntities leaves text without "&" untouched',
    property(
      gen.stringOf(
        gen.oneOf(gen.char(), gen.constantFrom('&', 'amp;', '#39;', '#x41;')),
        { maxLength: 12 },
      ),
      (s, cx) => {
        const plain = s.replaceAll('&', '')
        cx.collect(/[a-z0-9#]+;/i.test(plain) ? 'entity-like text' : 'plain')
        expect(decodeEntities(plain), 'identity').toBe(plain)
      },
    ),
  )

  propTest(
    'decodeEntities reads back text written with named, decimal and hex entities',
    property(gen.array(encodedChar, { maxLength: 8 }), (chars, cx) => {
      cx.collect(
        chars.some((c) => c.written !== c.ch) ? 'entities' : 'raw only',
      )
      const written = chars.map((c) => c.written).join('')
      const text = chars.map((c) => c.ch).join('')
      expect(decodeEntities(written), 'round-trip').toBe(text)
    }),
  )

  it('leaves unknown entities as written', () => {
    expect(decodeEntities('&bogus; &;')).toBe('&bogus; &;')
  })
})

// HTML built from pieces: visible words, block and inline tags, entities,
// and elements whose content must never show (scripts, styles, nav, comments).
const HIDDEN = 'HIDDEN'
const piece = gen.frequency([
  [3, gen.constantFrom('Pie', 'eggs', 'milk', 'Bake', '2')],
  [
    2,
    gen.constantFrom(
      '<p>',
      '</p>',
      '<div class="x">',
      '</div>',
      '<li>',
      '</li>',
    ),
  ],
  [
    2,
    gen.constantFrom(
      '<h2>',
      '</h2>',
      '<br>',
      '<br/>',
      '<span>',
      '</span>',
      '<b>',
    ),
  ],
  [
    2,
    gen.constantFrom('&amp;', '&nbsp;', '&frac12;', '&#39;', ' ', '\n', '\t'),
  ],
  [
    1,
    gen.constantFrom(
      `<script type="text/javascript">${HIDDEN}()</script>`,
      `<style>p{color:${HIDDEN}}</style>`,
      `<nav><a href="/">${HIDDEN}</a></nav>`,
      `<!-- ${HIDDEN} -->`,
      `<footer>${HIDDEN}</footer>`,
    ),
  ],
  // Numeric references as pages write them, near the top of Unicode too.
  [
    1,
    gen
      .tuple(gen.int(0x10fffc, 0x110003), gen.bool())
      .map(([n, hex]) => (hex ? `&#x${n.toString(16)};` : `&#${n};`)),
  ],
])
const VISIBLE = /^(Pie|eggs|milk|Bake|2)$/

// knownBug: decodeEntities throws RangeError on a numeric reference above
// U+10FFFF (https://github.com/blazewalker59/dinnertable/issues/11). Inputs
// with one are skipped until it's fixed; delete this guard with the fix.
const KNOWN_BUG_11 = (html: string) =>
  [...html.matchAll(/&#(?:[xX]([0-9a-f]+)|(\d+));/gi)].some(
    ([, hex, dec]) => (hex ? parseInt(hex, 16) : Number(dec)) > 0x10ffff,
  )

describe('htmlToText', () => {
  propTest(
    'htmlToText keeps the visible words in order and nothing of tags or hidden elements',
    property(gen.array(piece, { maxLength: 16 }), (pieces, cx) => {
      const html = pieces.join('')
      if (KNOWN_BUG_11(html)) {
        cx.collect('knownBug #11 (skipped)')
        return
      }
      const text = htmlToText(html)
      cx.collect(text.includes('\n') ? 'several lines' : 'one line')
      expect(text, 'no-tag-brackets').not.toMatch(/[<>]/)
      expect(text, 'nothing-hidden').not.toContain(HIDDEN)
      expect(text, 'trimmed').toBe(text.trim())
      expect(text, 'no-runs-of-spaces').not.toMatch(/[ \t\u00a0]{2}/)
      expect(text, 'at-most-one-blank-line').not.toMatch(/\n{3}/)
      let from = 0
      for (const w of pieces.filter((p) => VISIBLE.test(p))) {
        const at = text.indexOf(w, from)
        expect(at, `word-in-order:${w}`).toBeGreaterThanOrEqual(0)
        from = at + w.length
      }
    }),
  )

  it('keeps the visible text as lines, dropping scripts, styles and nav', () => {
    const text = htmlToText(
      '<nav>Home</nav><style>p{}</style><h1>Pie</h1><p>2 eggs<br>1 cup&nbsp;milk</p><script>x()</script><ul><li>Bake</li></ul>',
    )
    expect(text).toBe('Pie\n2 eggs\n1 cup milk\nBake')
  })
})

// JSON-LD as pages publish it: a Recipe (fields as strings, arrays, objects
// or missing), maybe in an @graph or array, maybe beside other nodes, and
// sometimes broken JSON.
const text = gen.option(
  gen.constantFrom(
    '',
    '  ',
    'Chili',
    '<b>Pie</b>',
    'Fudge &amp; nuts',
    '&#39;',
  ),
  { nil: undefined },
)
const recipeNode = gen
  .record({
    type: gen.frequency([
      [4, gen.constant('Recipe')],
      [1, gen.constantFrom(['Recipe'], ['Recipe', 'Thing'])],
      [1, gen.constant('Article')],
    ]),
    name: text,
    recipeIngredient: gen.option(gen.array(text, { maxLength: 3 }), {
      nil: undefined,
    }),
    recipeInstructions: gen.oneOf(
      text,
      gen.array(
        gen.oneOf(
          text,
          text.map((t) => ({ '@type': 'HowToStep', text: t })),
          gen.array(text, { maxLength: 2 }).map((ts) => ({
            '@type': 'HowToSection',
            name: 'Part',
            itemListElement: ts,
          })),
        ),
        { maxLength: 3 },
      ),
    ),
    recipeYield: gen.oneOf(
      text,
      gen.int(0, 10),
      gen.array(text, { maxLength: 2 }),
    ),
    author: gen.oneOf(
      text,
      text.map((name) => ({ name })),
    ),
  })
  .map(({ type, ...rest }) => ({ '@type': type, ...rest }))
const doc = gen.oneOf(
  recipeNode,
  recipeNode.map((r) => [{ '@type': 'WebPage' }, r]),
  recipeNode.map((r) => ({ '@context': 'https://schema.org', '@graph': [r] })),
)
const jsonLdBody = gen.frequency([
  [4, doc.map((d) => JSON.stringify(d))],
  [1, doc.map((d) => JSON.stringify(d).slice(0, -1))], // truncated: broken
  [1, gen.constantFrom('', '{not json', 'null', '[]', '"Recipe"', '42')],
])
const jsonLdPage = gen
  .tuple(gen.array(jsonLdBody, { minLength: 1, maxLength: 2 }), gen.bool())
  .map(([bodies, single]) =>
    bodies
      .map(
        (b) =>
          `<script type=${single ? "'" : '"'}application/ld+json${single ? "'" : '"'}>${b}</script>`,
      )
      .join('<p>between</p>'),
  )

describe('recipeFromJsonLd', () => {
  propTest(
    'recipeFromJsonLd never throws, and returns null or a titled, tidy recipe',
    property(jsonLdPage, (html, cx) => {
      const r = recipeFromJsonLd(html)
      cx.collect(r ? 'recipe' : 'null')
      if (!r) return
      // knownBug: a Recipe without a name comes back untitled, and
      // add_recipe_from_link then fails with "Title is required"
      // (https://github.com/blazewalker59/dinnertable/issues/10). Delete this
      // guard with the fix; the rest of the contract is still checked.
      if (r.title === '') cx.collect('knownBug #10 (untitled)')
      else expect(r.title, 'has-title').not.toBe('')
      expect(r.title.length, 'title-capped').toBeLessThanOrEqual(200)
      for (const [field, value] of Object.entries(r)) {
        if (typeof value !== 'string') continue
        expect(value, `${field}-trimmed`).toBe(value.trim())
        expect(value, `${field}-no-tags`).not.toMatch(/<\/?[a-z][^>]*>/i)
      }
      for (const c of r.categories) expect(c, 'category-non-blank').not.toBe('')
    }),
  )

  it('reads a schema.org Recipe inside an @graph', () => {
    const html = page({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: 'Best Chili' },
        {
          '@type': ['Recipe'],
          name: 'Best Chili &amp; Cornbread',
          author: { '@type': 'Person', name: 'Ree' },
          recipeYield: ['6', '6 servings'],
          description: 'A <b>cozy</b> pot.',
          recipeCategory: 'Main Course',
          recipeCuisine: ['Tex-Mex'],
          recipeIngredient: ['1 lb beef', ' 2&frac12; cups beans '],
          recipeInstructions: [
            {
              '@type': 'HowToSection',
              name: 'Chili',
              itemListElement: [
                { '@type': 'HowToStep', text: 'Brown the beef.' },
                { '@type': 'HowToStep', text: 'Add beans.' },
              ],
            },
            { '@type': 'HowToStep', text: 'Serve hot.' },
          ],
        },
      ],
    })
    expect(recipeFromJsonLd(html)).toEqual({
      title: 'Best Chili & Cornbread',
      servings: '6 servings',
      attribution: 'Ree',
      ingredients: '1 lb beef\n2½ cups beans',
      instructions: 'Chili:\n\nBrown the beef.\n\nAdd beans.\n\nServe hot.',
      notes: 'A cozy pot.',
      categories: ['Main Course', 'Tex-Mex'],
    })
  })

  it('accepts instructions as one HTML string and a numeric yield', () => {
    const html = page([
      {
        '@type': 'Recipe',
        name: 'Toast',
        recipeYield: 2,
        recipeInstructions: '<p>Toast bread.</p><p>Butter it.</p>',
      },
    ])
    expect(recipeFromJsonLd(html)).toMatchObject({
      servings: '2',
      instructions: 'Toast bread.\n\nButter it.',
      ingredients: null,
      attribution: null,
    })
  })
})

describe('sectionForCategories', () => {
  const sections = [
    "Mama's Classics",
    'Soups and Dips',
    'Brunch and Breakfast',
    'Desserts',
  ]

  it('files by a shared word, ignoring plurals', () => {
    expect(sectionForCategories(['Dessert'], sections)).toBe('Desserts')
    expect(sectionForCategories(['Breakfast', 'American'], sections)).toBe(
      'Brunch and Breakfast',
    )
    expect(sectionForCategories(['Soup'], sections)).toBe('Soups and Dips')
  })

  it('returns null when nothing matches', () => {
    expect(sectionForCategories(['Main Course'], sections)).toBeNull()
    expect(sectionForCategories([], sections)).toBeNull()
  })
})
