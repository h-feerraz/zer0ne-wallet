-- AlterTable
ALTER TABLE "settings" ADD COLUMN "plannedDailySpendingCents" INTEGER,
ADD CONSTRAINT "settings_plannedDailySpendingCents_check" CHECK ("plannedDailySpendingCents" >= 0);

-- CreateTable
CREATE TABLE "daily_expense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_expense_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "daily_expense_amountCents_check" CHECK ("amountCents" > 0)
);

-- CreateIndex
CREATE INDEX "daily_expense_userId_date_idx" ON "daily_expense"("userId", "date");

-- AddForeignKey
ALTER TABLE "daily_expense" ADD CONSTRAINT "daily_expense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
