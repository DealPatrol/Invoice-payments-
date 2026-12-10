-- Text-to-pay and overdue SMS reminders. Quiet hours and consent live in the app.

ALTER TABLE "User" ADD COLUMN "timezone" TEXT;
ALTER TABLE "Client" ADD COLUMN "timezone" TEXT;

CREATE TABLE "SmsConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT,
    "phone" TEXT NOT NULL,
    "optedIn" BOOLEAN NOT NULL DEFAULT false,
    "optedOut" BOOLEAN NOT NULL DEFAULT false,
    "method" TEXT NOT NULL,
    "consentText" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "consentedAt" TIMESTAMP(3),
    "optedOutAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SmsConsent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SmsConsent_userId_phone_key" ON "SmsConsent"("userId", "phone");
CREATE INDEX "SmsConsent_phone_idx" ON "SmsConsent"("phone");
CREATE INDEX "SmsConsent_userId_idx" ON "SmsConsent"("userId");

ALTER TABLE "SmsConsent" ADD CONSTRAINT "SmsConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SmsConsent" ADD CONSTRAINT "SmsConsent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SmsSuppression" (
    "phone" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "optedOutAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsSuppression_pkey" PRIMARY KEY ("phone")
);

CREATE TABLE "SmsMessage" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "invoiceId" TEXT,
    "phone" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "twilioSid" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SmsMessage_userId_idx" ON "SmsMessage"("userId");
CREATE INDEX "SmsMessage_invoiceId_idx" ON "SmsMessage"("invoiceId");
CREATE INDEX "SmsMessage_phone_idx" ON "SmsMessage"("phone");

ALTER TABLE "SmsMessage" ADD CONSTRAINT "SmsMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SmsMessage" ADD CONSTRAINT "SmsMessage_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SmsReminder" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "offset" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsReminder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SmsReminder_invoiceId_offset_key" ON "SmsReminder"("invoiceId", "offset");
CREATE INDEX "SmsReminder_invoiceId_idx" ON "SmsReminder"("invoiceId");

ALTER TABLE "SmsReminder" ADD CONSTRAINT "SmsReminder_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
