import { Suspense } from 'react'
import Link from 'next/link'
import { requireSession } from '@/auth/require-user'
import { SignOutButton } from './sign-out-button'

async function Session({ children }: { children: React.ReactNode }) {
  const session = await requireSession()

  return (
    <>
      <header className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm text-zinc-500 sm:px-6'>
        <Link href='/' className='mr-auto font-medium text-zinc-900 dark:text-zinc-100'>
          zer0ne-wallet
        </Link>
        <span className='hidden max-w-52 truncate sm:inline'>{session.user.email}</span>
        <nav aria-label='Navegação principal' className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <Link href='/cards' className='underline-offset-4 hover:underline'>Cartões</Link>
          <Link href='/recurrences' className='underline-offset-4 hover:underline'>Recorrências</Link>
          <Link href='/settings' className='underline-offset-4 hover:underline'>Configurações</Link>
          <SignOutButton />
        </nav>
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
