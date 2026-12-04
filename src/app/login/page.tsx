'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authClient } from '@/auth/auth-client'
import { authErrorMessage } from '@/auth/error-messages'

export default function LoginPage() {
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
    <main className='flex flex-1 flex-col items-center justify-center px-6'>
      <form onSubmit={onSubmit} className='flex w-full max-w-sm flex-col gap-4'>
        <h1 className='text-2xl font-semibold tracking-tight'>
          {signingUp ? 'Criar conta' : 'Entrar'}
        </h1>
        <Input name='email' type='email' placeholder='E-mail' autoComplete='email' required />
        <Input
          name='password'
          type='password'
          placeholder='Senha'
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          minLength={8}
          required
        />
        {error && (
          <p role='alert' className='text-sm text-red-600'>
            {error}
          </p>
        )}
        <Button type='submit' disabled={pending}>
          {signingUp ? 'Criar conta' : 'Entrar'}
        </Button>
        <button
          type='button'
          className='text-sm text-zinc-500 underline'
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
