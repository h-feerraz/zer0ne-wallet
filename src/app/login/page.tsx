import { Suspense } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/auth/auth'
import { LoginForm } from './login-form'

// A person who is already signed in goes straight to the app.
async function RedirectIfSignedIn() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (session) redirect('/')
  return null
}

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <LoginForm />
    </>
  )
}
