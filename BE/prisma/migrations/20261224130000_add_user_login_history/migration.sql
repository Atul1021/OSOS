-- AlterTable: RefreshSession device & activity columns
ALTER TABLE "RefreshSession"
  ADD COLUMN IF NOT EXISTS "deviceType" TEXT,
  ADD COLUMN IF NOT EXISTS "osName" TEXT,
  ADD COLUMN IF NOT EXISTS "browserName" TEXT,
  ADD COLUMN IF NOT EXISTS "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable: UserLoginHistory
CREATE TABLE IF NOT EXISTS "UserLoginHistory" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "organizationId" TEXT,
  "sessionFamilyId" TEXT,
  "roleCode" TEXT,
  "loginStatus" TEXT NOT NULL,
  "failureReason" TEXT,
  "authMethod" TEXT NOT NULL DEFAULT 'PASSWORD',
  "ipAddress" TEXT,
  "forwardedFor" TEXT,
  "userAgent" TEXT,
  "deviceType" TEXT,
  "osName" TEXT,
  "osVersion" TEXT,
  "browserName" TEXT,
  "browserVersion" TEXT,
  "deviceFingerprint" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "loggedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "loggedOutAt" TIMESTAMP(3),
  "logoutReason" TEXT,
  "createdBy" TEXT,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "UserLoginHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "UserLoginHistory_userId_loggedInAt_idx"
  ON "UserLoginHistory"("userId", "loggedInAt");

CREATE INDEX IF NOT EXISTS "UserLoginHistory_sessionFamilyId_idx"
  ON "UserLoginHistory"("sessionFamilyId");

CREATE INDEX IF NOT EXISTS "UserLoginHistory_ipAddress_idx"
  ON "UserLoginHistory"("ipAddress");

CREATE INDEX IF NOT EXISTS "UserLoginHistory_loginStatus_createdAt_idx"
  ON "UserLoginHistory"("loginStatus", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'UserLoginHistory_userId_fkey'
  ) THEN
    ALTER TABLE "UserLoginHistory"
      ADD CONSTRAINT "UserLoginHistory_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
