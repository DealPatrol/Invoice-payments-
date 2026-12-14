-- Opt-in overdue reminders. Existing invoices stay off. scheduleKey is null on older logs,
-- and Postgres unique indexes allow those nulls, so past daily sends are left as they are.
ALTER TABLE "Invoice" ADD COLUMN "remindersEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Invoice" ADD COLUMN "reminderOffsets" TEXT NOT NULL DEFAULT '3,7,14';

ALTER TABLE "ReminderLog" ADD COLUMN "scheduleKey" TEXT;
CREATE UNIQUE INDEX "ReminderLog_invoiceId_scheduleKey_key" ON "ReminderLog"("invoiceId", "scheduleKey");
