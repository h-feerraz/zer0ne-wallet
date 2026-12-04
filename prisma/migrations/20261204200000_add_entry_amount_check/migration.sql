-- Amounts are positive integer cents; the type gives the sign.
ALTER TABLE "entry" ADD CONSTRAINT "entry_amountCents_positive" CHECK ("amountCents" > 0);
