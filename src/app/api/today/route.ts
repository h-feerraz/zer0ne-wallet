import { requireSession } from '@/auth/require-user'
import { todayInSaoPaulo } from '@/lib/money'

// The projection uses the server's São Paulo date even when the device clock is wrong.
export async function GET() {
  await requireSession()
  return Response.json({ today: todayInSaoPaulo() }, { headers: { 'Cache-Control': 'no-store' } })
}
