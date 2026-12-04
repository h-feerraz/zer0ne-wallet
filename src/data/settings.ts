import type { PrismaClient } from '../generated/prisma/client'
import type { ThresholdSettings } from '../projection/balance-color'

/** Configuração. Null means "not set": the default threshold, and no planned daily spending. */
export type Settings = ThresholdSettings

// Every read and write is scoped to the user of the session (seam 2).
export async function getSettings(db: PrismaClient, userId: string): Promise<Settings> {
  const row = await db.settings.findUnique({ where: { userId } })
  return {
    attentionThresholdCents: row?.attentionThresholdCents ?? null,
    plannedDailySpendingCents: row?.plannedDailySpendingCents ?? null,
  }
}

export async function saveSettings(db: PrismaClient, userId: string, settings: Settings): Promise<void> {
  await db.settings.upsert({ where: { userId }, create: { userId, ...settings }, update: settings })
}
