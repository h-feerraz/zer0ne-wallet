-- AlterTable
ALTER TABLE "recurrence" ADD COLUMN "anchorDay" INTEGER,
ADD CONSTRAINT "recurrence_anchorDay_check" CHECK ("anchorDay" BETWEEN 1 AND 31);
