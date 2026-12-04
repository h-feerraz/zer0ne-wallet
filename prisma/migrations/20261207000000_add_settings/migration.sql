-- CreateTable
CREATE TABLE "settings" (
    "userId" TEXT NOT NULL,
    "attentionThresholdCents" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "settings_attentionThresholdCents_check" CHECK ("attentionThresholdCents" >= 0)
);

-- AddForeignKey
ALTER TABLE "settings" ADD CONSTRAINT "settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
