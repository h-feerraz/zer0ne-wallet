-- CreateTable
CREATE TABLE "card" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "closingDay" INTEGER NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "archivedOn" DATE,

    CONSTRAINT "card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_purchase" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "installments" INTEGER NOT NULL,
    "closingDay" INTEGER NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "recurrenceId" TEXT,
    "occurrenceDate" DATE,

    CONSTRAINT "card_purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_recurrence" (
    "recurrenceId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "installments" INTEGER NOT NULL,
    "closingDay" INTEGER NOT NULL,
    "dueDay" INTEGER NOT NULL,

    CONSTRAINT "card_recurrence_pkey" PRIMARY KEY ("recurrenceId")
);

-- CreateTable
CREATE TABLE "statement_payment" (
    "cardId" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "date" DATE NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "purchaseTotalCents" BIGINT NOT NULL,

    CONSTRAINT "statement_payment_pkey" PRIMARY KEY ("cardId","dueDate")
);

-- CreateIndex
CREATE INDEX "card_userId_idx" ON "card"("userId");

-- CreateIndex
CREATE INDEX "card_purchase_cardId_date_idx" ON "card_purchase"("cardId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "card_purchase_recurrenceId_occurrenceDate_key" ON "card_purchase"("recurrenceId", "occurrenceDate");

-- CreateIndex
CREATE INDEX "card_recurrence_cardId_idx" ON "card_recurrence"("cardId");

-- AddForeignKey
ALTER TABLE "card" ADD CONSTRAINT "card_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_purchase" ADD CONSTRAINT "card_purchase_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "card"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_purchase" ADD CONSTRAINT "card_purchase_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "card_recurrence"("recurrenceId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_recurrence" ADD CONSTRAINT "card_recurrence_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "recurrence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_recurrence" ADD CONSTRAINT "card_recurrence_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "card"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_payment" ADD CONSTRAINT "statement_payment_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "card"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "card" ADD CONSTRAINT "card_billing_days_check"
    CHECK ("closingDay" BETWEEN 1 AND 31 AND "dueDay" BETWEEN 1 AND 31);
ALTER TABLE "card_purchase" ADD CONSTRAINT "card_purchase_values_check"
    CHECK ("installments" BETWEEN 1 AND 120 AND "amountCents" >= "installments"
        AND "closingDay" BETWEEN 1 AND 31 AND "dueDay" BETWEEN 1 AND 31);
ALTER TABLE "card_recurrence" ADD CONSTRAINT "card_recurrence_values_check"
    CHECK ("installments" BETWEEN 1 AND 120 AND "closingDay" BETWEEN 1 AND 31 AND "dueDay" BETWEEN 1 AND 31);
ALTER TABLE "statement_payment" ADD CONSTRAINT "statement_payment_values_check"
    CHECK ("amountCents" > 0 AND "purchaseTotalCents" > 0);
