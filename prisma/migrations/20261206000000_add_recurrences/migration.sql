-- CreateEnum
CREATE TYPE "RecurrenceUnit" AS ENUM ('day', 'week', 'month', 'year');

-- AlterTable
ALTER TABLE "entry" ADD COLUMN     "occurrenceDate" DATE,
ADD COLUMN     "recurrenceId" TEXT;

-- CreateTable
CREATE TABLE "recurrence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "EntryType" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "startDate" DATE NOT NULL,
    "intervalCount" INTEGER NOT NULL,
    "intervalUnit" "RecurrenceUnit" NOT NULL,
    "endDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurrence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recurrence_userId_idx" ON "recurrence"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "entry_recurrenceId_occurrenceDate_key" ON "entry"("recurrenceId", "occurrenceDate");

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "recurrence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurrence" ADD CONSTRAINT "recurrence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Amounts are positive integer cents, and an interval is at least 1.
ALTER TABLE "recurrence" ADD CONSTRAINT "recurrence_amountCents_positive" CHECK ("amountCents" > 0);
ALTER TABLE "recurrence" ADD CONSTRAINT "recurrence_intervalCount_positive" CHECK ("intervalCount" >= 1);
