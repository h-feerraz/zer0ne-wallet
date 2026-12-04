// The one list of entry types and statuses. The Prisma enums in schema.prisma must match;
// TypeScript checks it where database rows are converted (src/data/entries.ts).
export const ENTRY_TYPES = ['income', 'expense', 'saving'] as const
export type EntryType = (typeof ENTRY_TYPES)[number]

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  income: 'Entrada',
  expense: 'Saída',
  saving: 'Economia',
}

export const ENTRY_STATUSES = ['planned', 'confirmed'] as const
export type EntryStatus = (typeof ENTRY_STATUSES)[number]
