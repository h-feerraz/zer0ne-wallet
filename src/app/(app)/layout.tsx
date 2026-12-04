import { Suspense } from 'react'
import Link from 'next/link'
import { requireSession } from '@/auth/require-user'
import { SignOutButton } from './sign-out-button'

async function Session({ children }: { children: React.ReactNode }) {
  const session = await requireSession()

  return (
    <>
      <a href='#conteudo' className='sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-3'>Ir para o conteúdo</a>
      <header className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-3 text-sm text-muted-foreground sm:px-6'>
        <Link href='/' className='mr-auto text-base font-bold tracking-tight text-primary'>
          zer0ne-wallet
        </Link>
        <span className='hidden max-w-52 truncate sm:inline'>{session.user.email}</span>
        <nav aria-label='Navegação principal' className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <Link href='/cards' className='rounded-md px-1 py-2 font-medium hover:text-primary hover:underline underline-offset-4'>Cartões</Link>
          <Link href='/recurrences' className='rounded-md px-1 py-2 font-medium hover:text-primary hover:underline underline-offset-4'>Recorrências</Link>
          <Link href='/settings' className='rounded-md px-1 py-2 font-medium hover:text-primary hover:underline underline-offset-4'>Configurações</Link>
          <SignOutButton />
        </nav>
      </header>
      <div id='conteudo' tabIndex={-1} className='flex flex-1 flex-col'>{children}</div>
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
