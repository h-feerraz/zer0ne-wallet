'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authClient } from '@/auth/auth-client'
import { authErrorMessage } from '@/auth/error-messages'

export function LoginForm() {
  const router = useRouter()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    setError(null)
    setPending(true)
    const { error } =
      mode === 'sign-up'
        ? await authClient.signUp.email({ email, password, name: email.split('@')[0] })
        : await authClient.signIn.email({ email, password })
    setPending(false)
    if (error) {
      setError(authErrorMessage(error))
      return
    }
    router.push('/')
    router.refresh()
  }

  const signingUp = mode === 'sign-up'
  return (
    <main className='flex flex-1 flex-col items-center justify-center px-6 py-10'>
      <form onSubmit={onSubmit} className='flex w-full max-w-sm flex-col gap-4 rounded-3xl border bg-card p-6 shadow-sm sm:p-8'>
        <p className='font-bold tracking-tight text-primary'>zer0ne-wallet</p>
        <h1 className='text-2xl font-semibold tracking-tight'>
          {signingUp ? 'Criar conta' : 'Entrar'}
        </h1>
        <label htmlFor='email' className='text-sm font-medium'>E-mail</label>
        <Input id='email' name='email' type='email' autoComplete='email' spellCheck={false} required />
        <label htmlFor='password' className='text-sm font-medium'>Senha</label>
        <Input
          id='password'
          name='password'
          type='password'
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          minLength={8}
          required
        />
        {error && (
          <p role='alert' className='text-sm text-red-600 dark:text-red-400'>
            {error}
          </p>
        )}
        <Button type='submit' disabled={pending}>
          {pending ? 'Aguarde…' : signingUp ? 'Criar conta' : 'Entrar'}
        </Button>
        <button
          type='button'
          className='text-sm text-muted-foreground underline'
          onClick={() => {
            setError(null)
            setMode(signingUp ? 'sign-in' : 'sign-up')
          }}
        >
          {signingUp ? 'Já tenho conta' : 'Criar conta'}
        </button>
      </form>
    </main>
  )
}
