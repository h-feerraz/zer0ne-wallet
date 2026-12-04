const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Money is stored as integer cents and shown in reais.
export const formatCents = (cents: number) => brl.format(cents / 100)

// Cents as the text a person types in the amount field: '1.234,56', no currency sign.
export const centsToReais = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// The largest value of a 32-bit Postgres INTEGER, which is how amounts are stored.
export const MAX_AMOUNT_CENTS = 2_147_483_647

export type ParsedReais = { cents: number } | { error: 'invalid' | 'too-high' }

// Reads what a person types ("1.234,56", "12,5", "12") as positive integer cents.
// A dot is always a thousands separator. Zero, negatives and other text are 'invalid'.
export function parseReais(text: string): ParsedReais {
  const value = text.trim()
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value)) return { error: 'invalid' }
  const [whole, fraction = ''] = value.replace(/\./g, '').split(',')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (cents <= 0) return { error: 'invalid' }
  if (cents > MAX_AMOUNT_CENTS) return { error: 'too-high' }
  return { cents }
}

export function parseReaisToCents(text: string): number | null {
  const result = parseReais(text)
  return 'cents' in result ? result.cents : null
}

// "Today" is a calendar day in America/Sao_Paulo, as 'YYYY-MM-DD'.
export const todayInSaoPaulo = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now)

// A real calendar day as 'YYYY-MM-DD', with the year between 2000 and 2100.
// Dates beyond the 12-month projection are accepted; they just do not show up in it.
export function isValidEntryDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (year < 2000 || year > 2100) return false
  const built = new Date(Date.UTC(year, month - 1, day))
  return built.getUTCFullYear() === year && built.getUTCMonth() === month - 1 && built.getUTCDate() === day
}
