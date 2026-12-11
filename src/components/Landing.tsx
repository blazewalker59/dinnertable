// The public homepage: what signed-out visitors (and link previews) see at /.
// Everything shown here is made-up sample content — never a family's real
// recipes, members or photos.
import { Link } from '@tanstack/react-router'
import { GoogleSignIn } from './GoogleSignIn'
import { IngredientChecklist, Steps } from './RecipeReading'
import { Sprig } from './Sprig'

const SAMPLE = {
  title: 'Skillet Cornbread',
  from: 'Grandma June',
  servings: 'Serves 8',
  ingredients: `1 cup yellow cornmeal
1 cup flour
1 Tbsp sugar
2 tsp baking powder
1 tsp salt
1 cup buttermilk
2 eggs
4 Tbsp butter`,
  instructions: `Put the cast-iron skillet in the oven and heat both to 425°F.

Whisk the dry things together. Beat the buttermilk and eggs, then stir them in until just combined.

Melt the butter in the hot skillet, swirl it around, and pour most of it into the batter.

Pour the batter into the skillet. It should sizzle. Bake 20 minutes, until golden.`,
}

const SAMPLE_SECTIONS = [
  { name: 'Weeknight Suppers', count: 14 },
  { name: 'Sunday Dinners', count: 9 },
  { name: 'Breads & Biscuits', count: 6 },
  { name: 'Desserts', count: 11 },
]

const SAMPLE_RECENT = [
  {
    title: 'Lemon Rosemary Roast Chicken',
    detail: 'From Aunt Ruth · added by Sam',
    tag: 'Sunday Dinners',
    fav: true,
  },
  {
    title: 'Skillet Cornbread',
    detail: 'From Grandma June · added by Ana',
    tag: 'Breads & Biscuits',
    card: true,
  },
  {
    title: 'Brown Butter Oat Cookies',
    detail: 'Added by Theo',
    tag: 'Desserts',
  },
]

export function Landing() {
  return (
    <div className="linen min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-card pt-[env(safe-area-inset-top)]">
        <nav
          aria-label="Main"
          className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
        >
          <a href="#top" className="flex min-h-11 items-center gap-2">
            <Sprig className="h-4 w-8 sm:h-5 sm:w-10" />
            <span className="font-display text-xl font-semibold tracking-tight">
              dinnertable
            </span>
          </a>
          <div className="flex items-center gap-1 sm:gap-4">
            <a
              href="#how"
              className="link hidden px-2 font-normal sm:inline-flex"
            >
              How it works
            </a>
            <a
              href="#peek"
              className="link hidden px-2 font-normal sm:inline-flex"
            >
              Take a peek
            </a>
            <Link to="/login" className="btn-primary rounded-full px-5">
              Sign in
            </Link>
          </div>
        </nav>
      </header>

      <main id="top">
        <Hero />
        <HowItWorks />
        <Peek />
        <Features />
        <PullUpAChair />
      </main>

      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-ink-soft sm:flex-row sm:px-6">
          <p className="flex items-center gap-2">
            <Sprig className="h-3 w-6" />
            dinnertable · a family recipe shelf
          </p>
          <Link to="/login" className="link">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  )
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 md:grid-cols-[1.05fr_1fr] md:gap-8 md:pt-20 md:pb-24"
    >
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-petal-deep uppercase">
          <Sprig className="h-4 w-8" />A family recipe shelf
        </p>
        <h1
          id="hero-title"
          className="mt-3 font-display text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl"
        >
          Every recipe your family loves, kept at one{' '}
          <em className="font-medium text-leaf-deep">table</em>.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-ink-soft">
          Save the dishes that taste like home — typed up, or straight from the
          stained, handwritten card. Share them with everyone at the table, then
          cook from them in stove mode.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          <GoogleSignIn label="Sign in with Google" />
          <a href="#how" className="link text-base">
            See how it works ↓
          </a>
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          Private to one family. Members join by invitation.
        </p>
      </div>
      <HeroIllustration />
    </section>
  )
}

/** A handwritten sample card propped against a steaming pot. */
function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md md:max-w-none">
      <Pot className="absolute -top-6 right-0 w-[58%] max-w-72 sm:-top-10" />
      <figure
        aria-label="Sample recipe card: Grandma June's Skillet Cornbread"
        className="index-card relative mt-24 mr-auto w-[88%] max-w-sm -rotate-3 rounded-md px-6 pt-4 pb-6 shadow-[0_18px_40px_-18px_rgb(122_85_54/0.55),0_2px_6px_rgb(122_85_54/0.12)] sm:mt-32"
      >
        {/* A strip of tape holding the card. */}
        <span
          aria-hidden
          className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2 bg-petal/70 shadow-sm"
        />
        <p className="font-hand text-[2rem] leading-[2.5rem] font-semibold text-ink">
          Skillet Cornbread
        </p>
        <p className="font-hand text-xl text-petal-deep">from Grandma June</p>
        <ul className="font-hand text-[1.35rem] text-ink/85">
          <li>1 c. cornmeal · 1 c. flour</li>
          <li>1 c. buttermilk · 2 eggs</li>
          <li>4 Tbsp butter — melted in the pan!</li>
          <li className="text-leaf-deep">
            heat the skillet first{' '}
            <span className="font-sans text-base text-petal-accent">
              {'♥\uFE0E'}
            </span>
          </li>
        </ul>
        <figcaption className="absolute -bottom-3 right-4 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-ink-soft shadow-sm">
          Sample card
        </figcaption>
      </figure>
    </div>
  )
}

function Pot({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 220" aria-hidden className={className} fill="none">
      {/* steam */}
      <g
        stroke="var(--color-line-strong)"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.6"
      >
        <path className="steam" d="M92 70c-10-12 10-20 0-34s8-22 2-32" />
        <path className="steam" d="M122 66c-10-14 12-22 0-38s10-20 4-28" />
        <path className="steam" d="M152 70c-10-12 10-20 0-34s8-22 2-32" />
      </g>
      {/* lid */}
      <ellipse cx="122" cy="98" rx="86" ry="14" fill="var(--color-leaf-deep)" />
      <rect
        x="110"
        y="78"
        width="24"
        height="12"
        rx="6"
        fill="var(--color-wood-deep)"
      />
      <ellipse cx="122" cy="92" rx="62" ry="8" fill="#5f7d5f" />
      {/* body */}
      <path
        d="M40 104h164v58c0 26-28 40-82 40s-82-14-82-40v-58z"
        fill="var(--color-leaf-deep)"
      />
      <path
        d="M40 104h164v10c0 6-36 12-82 12s-82-6-82-12v-10z"
        fill="#45604a"
      />
      {/* handles */}
      <path
        d="M40 120h-14a10 10 0 0 0 0 20h14"
        stroke="var(--color-leaf-deep)"
        strokeWidth="8"
      />
      <path
        d="M204 120h14a10 10 0 0 1 0 20h-14"
        stroke="var(--color-leaf-deep)"
        strokeWidth="8"
      />
      {/* a painted sprig on the enamel */}
      <path
        d="M80 172c20-4 48-10 66-26"
        stroke="var(--color-cream)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M100 168c-2-7 2-12 9-13 0 7-3 11-9 13z"
        fill="var(--color-leaf)"
      />
      <path
        d="M118 161c-3-6 0-12 7-14 1 7-1 12-7 14z"
        fill="var(--color-leaf)"
      />
      <circle cx="146" cy="146" r="5" fill="var(--color-petal)" />
      <circle cx="146" cy="146" r="2" fill="var(--color-petal-accent)" />
    </svg>
  )
}

const STEPS = [
  {
    title: 'Save it',
    body: 'Type a recipe in, or photograph the card in Grandma’s handwriting. AI scan drafts the recipe from up to four photos, and the card itself stays attached — stains and all.',
    icon: (
      <path
        d="M7 5h10a2 2 0 0 1 2 2v12l-7-3-7 3V7a2 2 0 0 1 2-2z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    ),
  },
  {
    title: 'Share it',
    body: 'Everyone in the family signs in and sees the same shelf. Anyone can fix a typo or add the story behind a dish, wiki-style, and heart their favorites.',
    icon: (
      <>
        <circle cx="9" cy="9" r="3" stroke="currentColor" strokeWidth="1.8" />
        <circle
          cx="16.5"
          cy="10"
          r="2.5"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14.5 15c2.6-.4 4.8.8 5.5 3.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    ),
  },
  {
    title: 'Cook it',
    body: 'Stove mode is made for a phone propped by the burner: big type, ingredients you tick off as they go in, numbered steps, and a switch that keeps the screen awake.',
    icon: (
      <>
        <path
          d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9 4c-1 1.5 1 2.5 0 4M13 4c-1 1.5 1 2.5 0 4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    ),
  },
]

function HowItWorks() {
  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className="scroll-mt-20 border-y border-line bg-cream"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <SectionTitle id="how-title" eyebrow="How it works">
          From the recipe box to the stove
        </SectionTitle>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="relative rounded-2xl border border-line bg-card p-6 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-full bg-leaf/30 text-leaf-deep">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden
                    className="size-6"
                  >
                    {s.icon}
                  </svg>
                </span>
                <h3 className="font-display text-2xl font-semibold">
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.title}
                </h3>
                <span
                  aria-hidden
                  className="ml-auto font-hand text-4xl font-semibold text-petal-accent"
                >
                  {i + 1}
                </span>
              </div>
              <p className="mt-4 leading-7 text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Peek() {
  return (
    <section id="peek" aria-labelledby="peek-title" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <SectionTitle id="peek-title" eyebrow="Take a peek">
          The shelf, and stove mode
        </SectionTitle>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-ink-soft">
          Sample recipes and names, made up for this page. Go ahead and tick off
          an ingredient.
        </p>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
          <SampleShelf />
          <SampleStove />
        </div>
      </div>
    </section>
  )
}

function BrowserFrame({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <figure
      aria-label={label}
      className="overflow-hidden rounded-2xl border border-line bg-cream shadow-[0_24px_50px_-28px_rgb(122_85_54/0.5)]"
    >
      <div className="flex items-center gap-3 border-b border-line bg-card px-4 py-3">
        <Sprig className="h-4 w-8" />
        <span className="font-display text-lg font-semibold tracking-tight">
          dinnertable
        </span>
        <span className="ml-auto rounded-full bg-petal/50 px-2.5 py-0.5 text-xs font-semibold text-petal-deep">
          Sample
        </span>
      </div>
      {children}
    </figure>
  )
}

function SampleShelf() {
  return (
    <BrowserFrame label="Sample of the recipe shelf">
      <div className="px-4 py-5 sm:px-6">
        <p className="text-sm font-semibold text-petal-deep">
          Our family’s recipes
        </p>
        <p className="mt-0.5 font-display text-2xl font-semibold tracking-tight">
          The family recipe shelf
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {SAMPLE_SECTIONS.map((s) => (
            <li
              key={s.name}
              className="rounded-2xl border border-line bg-gradient-to-br from-petal/30 via-card to-leaf/15 px-4 py-3 shadow-sm"
            >
              <div className="font-display font-semibold sm:text-lg">
                {s.name}
              </div>
              <div className="text-sm text-ink-soft">{s.count} recipes</div>
            </li>
          ))}
        </ul>
        <p className="mt-6 mb-2 font-display text-xl font-semibold">
          Recently added
        </p>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {SAMPLE_RECENT.map((r) => (
            <li key={r.title} className="flex items-center gap-3 px-4 py-3">
              <span
                aria-hidden
                className={`grid size-12 shrink-0 place-items-center rounded-xl border border-line ${
                  r.card
                    ? 'index-card [--head:0.9rem] [--rule:0.5rem]'
                    : 'bg-cream'
                }`}
              >
                {!r.card && <Sprig className="h-4 w-8" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {r.title}
                  {r.fav && (
                    <span
                      className="ml-1.5 text-petal-accent"
                      aria-label="Favorited"
                    >
                      ♥
                    </span>
                  )}
                </span>
                <span className="block truncate text-sm text-ink-soft">
                  {r.detail}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-full bg-leaf/25 px-2.5 py-0.5 text-xs font-semibold text-leaf-deep sm:inline">
                {r.tag}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </BrowserFrame>
  )
}

function SampleStove() {
  return (
    <div className="mx-auto w-full max-w-sm rounded-[2.5rem] border-8 border-ink bg-ink shadow-[0_30px_60px_-30px_rgb(51_48_43/0.6)]">
      {/* Scrollable, so it takes keyboard focus (WCAG 2.1.1). */}
      <figure
        tabIndex={0}
        aria-label="Sample of stove mode on a phone"
        className="max-h-[38rem] overflow-y-auto rounded-[2rem] bg-cream px-5 pt-6 pb-8"
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-leaf-deep">
            ← Breads &amp; Biscuits
          </span>
          <span className="rounded-full bg-petal/50 px-2.5 py-0.5 text-xs font-semibold text-petal-deep">
            Sample
          </span>
        </div>
        <p className="mt-2 font-display text-3xl font-semibold tracking-tight">
          {SAMPLE.title}
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          From {SAMPLE.from} · {SAMPLE.servings}
        </p>
        <span className="mt-3 inline-flex min-h-11 items-center gap-3 rounded-full border border-line bg-card py-1.5 pr-4 pl-1.5 text-sm font-semibold">
          <span
            aria-hidden
            className="relative h-7 w-12 rounded-full bg-leaf-deep after:absolute after:top-1 after:left-6 after:size-5 after:rounded-full after:bg-white after:shadow"
          />
          Screen stays on
        </span>
        <StoveHeading>Ingredients</StoveHeading>
        <IngredientChecklist text={SAMPLE.ingredients} />
        <StoveHeading>Instructions</StoveHeading>
        <Steps text={SAMPLE.instructions} />
      </figure>
    </div>
  )
}

function StoveHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-7 mb-3 flex items-center gap-2 border-b border-line pb-2 font-display text-xl font-semibold text-leaf-deep">
      <Sprig className="h-3 w-6" />
      {children}
    </p>
  )
}

const FEATURES = [
  {
    title: 'Search by ingredient',
    body: 'Type “buttermilk” and find every recipe that uses it — titles, steps and notes too.',
  },
  {
    title: 'Sections, like the book',
    body: 'Organized the way your family cookbook is, from Weeknight Suppers to Desserts.',
  },
  {
    title: 'The story stays with it',
    body: '“She always used the 9×13 dish.” Notes keep the tips and memories beside the recipe.',
  },
  {
    title: 'On your Home Screen',
    body: 'Install it like an app on your phone or tablet, ready on the counter.',
  },
  {
    title: 'Copy the ingredients',
    body: 'One tap puts the list on your clipboard, ready for the grocery list.',
  },
  {
    title: 'Bring your AI assistant',
    body: 'Members can make a token so an assistant reads recipes over MCP — to plan the week’s shopping, say — or adds new ones.',
  },
]

function Features() {
  return (
    <section
      aria-labelledby="features-title"
      className="border-y border-line bg-cream"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <SectionTitle id="features-title" eyebrow="The little things">
          Made for a real kitchen
        </SectionTitle>
        <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex gap-3">
              <Sprig className="mt-1.5 h-3 w-6 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-semibold">
                  {f.title}
                </h3>
                <p className="mt-1 leading-7 text-ink-soft">{f.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function PullUpAChair() {
  return (
    <section aria-labelledby="chair-title" className="relative overflow-hidden">
      <div className="mx-auto max-w-3xl px-4 pt-16 pb-10 text-center sm:px-6 md:pt-20">
        <PlaceSetting className="mx-auto h-24 w-auto sm:h-28" />
        <h2
          id="chair-title"
          className="mt-6 font-display text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          Pull up a chair.
        </h2>
        <p className="mx-auto mt-4 max-w-md text-lg leading-8 text-ink-soft">
          dinnertable is private to one family. If you’ve been invited, sign in
          with the Google account your invitation went to.
        </p>
        <GoogleSignIn
          label="Sign in with Google"
          className="mt-8 flex flex-col items-center"
        />
        <p className="mx-auto mt-6 max-w-sm text-sm text-ink-soft">
          Not on the list yet? Ask whoever keeps your family’s shelf to add your
          email.
        </p>
      </div>
      {/* The edge of the wooden table. */}
      <div
        aria-hidden
        className="h-4 bg-gradient-to-b from-wood to-wood-deep"
      />
    </section>
  )
}

/** A plate between a fork and a knife, on a folded napkin. */
function PlaceSetting({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 110" aria-hidden className={className} fill="none">
      <path
        d="M58 22h104l-10 80H68z"
        fill="var(--color-petal)"
        opacity="0.55"
      />
      <circle
        cx="110"
        cy="58"
        r="44"
        fill="var(--color-card)"
        stroke="var(--color-line-strong)"
        strokeOpacity="0.5"
        strokeWidth="2"
      />
      <circle
        cx="110"
        cy="58"
        r="31"
        stroke="var(--color-line)"
        strokeWidth="2"
      />
      <g transform="translate(94 50)">
        <path
          d="M4 14 C 10 12, 22 10, 30 2"
          stroke="var(--color-leaf-deep)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path d="M11 13c-1-4 1-6 4-7 0 4-1 6-4 7z" fill="var(--color-leaf)" />
        <circle cx="29" cy="3" r="3" fill="var(--color-petal-accent)" />
      </g>
      {/* fork */}
      <g stroke="var(--color-wood-deep)" strokeWidth="3" strokeLinecap="round">
        <path d="M40 18v22M34 18v16M46 18v16M34 34c0 6 12 6 12 0M40 40v56" />
      </g>
      {/* knife */}
      <path
        d="M180 96V20c8 6 10 22 6 36h-6"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SectionTitle({
  id,
  eyebrow,
  children,
}: {
  id: string
  eyebrow: string
  children: React.ReactNode
}) {
  return (
    <div className="text-center">
      <p className="font-hand text-2xl font-semibold text-petal-deep">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-1 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
      >
        {children}
      </h2>
    </div>
  )
}
