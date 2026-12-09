-- Google Sheets add-on: pay-link keys (hashed) and the public install waitlist.
CREATE TABLE "SheetsLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "SheetsLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SheetsLink_tokenHash_key" ON "SheetsLink"("tokenHash");
CREATE INDEX "SheetsLink_userId_idx" ON "SheetsLink"("userId");

ALTER TABLE "SheetsLink" ADD CONSTRAINT "SheetsLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SheetsWaitlist" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'sheets',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SheetsWaitlist_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SheetsWaitlist_email_key" ON "SheetsWaitlist"("email");
