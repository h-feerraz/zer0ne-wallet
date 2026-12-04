import { Suspense } from 'react'
import { requireSession } from '@/auth/require-user'
import { SignOutButton } from './sign-out-button'

async function Session({ children }: { children: React.ReactNode }) {
  const session = await requireSession()

  return (
    <>
      <header className='flex items-center justify-end gap-3 px-6 py-3 text-sm text-zinc-500'>
        <span>{session.user.email}</span>
        <SignOutButton />
      </header>
      {children}
    </>
  )
}

// Every page of the app requires a session; without one the person goes to /login.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Session>{children}</Session>
    </Suspense>
  )
}
