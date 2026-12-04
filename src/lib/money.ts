const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Money is stored as integer cents and shown in reais.
export const formatCents = (cents: number) => brl.format(cents / 100)

// Reads what a person types ("1.234,56", "12,5", "12") as positive integer cents.
// Returns null for anything else, including zero.
export function parseReaisToCents(text: string): number | null {
  const value = text.trim()
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.replace(/\./g, '').split(',')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null
}

// "Today" is a calendar day in America/Sao_Paulo, as 'YYYY-MM-DD'.
export const todayInSaoPaulo = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now)
