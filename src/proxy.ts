import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

// Optimistic gate: no session cookie means go to the sign-in page. Pages still
// validate the session on the server (see src/app/(app)/layout.tsx).
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api/auth(?:/|$)|login(?:/|$)|_next/static|_next/image|favicon.ico).*)'],
}
