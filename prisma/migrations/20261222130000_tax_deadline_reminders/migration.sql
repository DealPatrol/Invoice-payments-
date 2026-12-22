-- Optional estimated-tax email reminders. Existing accounts stay off.
CREATE TABLE "TaxDeadlineReminder" (
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxDeadlineReminder_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "TaxDeadlineReminderLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "sentTo" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaxDeadlineReminderLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TaxDeadlineReminderLog_userId_dueDate_key" ON "TaxDeadlineReminderLog"("userId", "dueDate");
CREATE INDEX "TaxDeadlineReminderLog_dueDate_idx" ON "TaxDeadlineReminderLog"("dueDate");

ALTER TABLE "TaxDeadlineReminder" ADD CONSTRAINT "TaxDeadlineReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaxDeadlineReminderLog" ADD CONSTRAINT "TaxDeadlineReminderLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "TaxDeadlineReminder"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
