import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { GoogleSignIn } from '../components/GoogleSignIn'
import { Sprig } from '../components/Sprig'

export const Route = createFileRoute('/login')({
  beforeLoad: ({ context }) => {
    if (context.me) throw redirect({ to: '/' })
  },
  head: () => ({ meta: [{ title: 'Sign in · dinnertable' }] }),
  component: Login,
})

function Login() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <Sprig className="mb-4 h-10 w-20" />
      <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
        dinnertable
      </h1>
      <p className="mt-3 max-w-sm text-ink-soft">
        The family recipe shelf — recipes worth keeping, from our kitchen to
        yours.
      </p>
      <GoogleSignIn className="mt-8" />
      <p className="mt-8 max-w-xs text-xs text-ink-soft">
        Family members only — ask Blaze to add your email if you can't get in.
      </p>
      <Link to="/" className="link mt-4 font-normal">
        ← What is dinnertable?
      </Link>
    </main>
  )
}
