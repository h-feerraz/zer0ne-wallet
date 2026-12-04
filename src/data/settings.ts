import type { PrismaClient } from '../generated/prisma/client'
import type { ThresholdSettings } from '../projection/balance-color'

// Every read and write is scoped to the user of the session (seam 2).
export async function getSettings(db: PrismaClient, userId: string): Promise<ThresholdSettings> {
  const row = await db.settings.findUnique({ where: { userId } })
  return { attentionThresholdCents: row?.attentionThresholdCents ?? null }
}

/** Null goes back to the default threshold. */
export async function saveAttentionThreshold(db: PrismaClient, userId: string, cents: number | null): Promise<void> {
  await db.settings.upsert({
    where: { userId },
    create: { userId, attentionThresholdCents: cents },
    update: { attentionThresholdCents: cents },
  })
}
