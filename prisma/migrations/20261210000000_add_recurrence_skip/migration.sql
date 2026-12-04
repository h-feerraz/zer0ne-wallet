-- CreateTable
CREATE TABLE "recurrence_skip" (
    "id" TEXT NOT NULL,
    "recurrenceId" TEXT NOT NULL,
    "occurrenceDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recurrence_skip_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recurrence_skip_recurrenceId_occurrenceDate_key" ON "recurrence_skip"("recurrenceId", "occurrenceDate");

-- AddForeignKey
ALTER TABLE "recurrence_skip" ADD CONSTRAINT "recurrence_skip_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "recurrence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

