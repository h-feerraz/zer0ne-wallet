import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from './auth'

// Validates the session on the server, not just in a layout or the proxy, because layouts
// do not rerun on client navigation and do not protect Server Actions or Route Handlers.
export async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect('/login')
  return session
}

// The id of the signed-in user, or a redirect to /login. Every per-user data access
// takes its userId from here, never from the client.
export async function requireUser(): Promise<string> {
  return (await requireSession()).user.id
}
