BEGIN;

ALTER TABLE "UserProfile" ADD COLUMN IF NOT EXISTS "mobilePhoneHash" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "UserProfile_mobilePhoneHash_key" ON "UserProfile"("mobilePhoneHash");

ALTER TABLE "PortalEnrolment"
  ADD COLUMN IF NOT EXISTS "mobileUserId" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS "mobileDobEncrypted" TEXT,
  ADD COLUMN IF NOT EXISTS "mobileDocumentEncrypted" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "PortalEnrolment_mobileUserId_key" ON "PortalEnrolment"("mobileUserId");

CREATE TABLE IF NOT EXISTS "SiosMobileOtp" (
  "phoneHash" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL UNIQUE,
  "purpose" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastSentAt" TIMESTAMP(3) NOT NULL,
  "windowStartedAt" TIMESTAMP(3) NOT NULL,
  "sendCount" INTEGER NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "usedAt" TIMESTAMP(3),
  "grantHash" TEXT UNIQUE,
  "grantExpiresAt" TIMESTAMP(3)
);

COMMIT;
