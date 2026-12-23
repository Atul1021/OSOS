-- AlterTable: Role hierarchyOrder and commConfig
ALTER TABLE "Role"
  ADD COLUMN IF NOT EXISTS "hierarchyOrder" INTEGER NOT NULL DEFAULT 99,
  ADD COLUMN IF NOT EXISTS "commConfig" JSONB;

-- AlterTable: User commConfig
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "commConfig" JSONB;

-- CreateTable: NotificationBroadcast
CREATE TABLE IF NOT EXISTS "NotificationBroadcast" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "updatedById" TEXT,
  "broadcastType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "categoryRoleCode" TEXT NOT NULL,
  "targetRoleCodes" TEXT[] NOT NULL,
  "customFields" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "NotificationBroadcast_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "NotificationBroadcast_organizationId_createdAt_idx"
  ON "NotificationBroadcast"("organizationId", "createdAt");

CREATE INDEX IF NOT EXISTS "NotificationBroadcast_broadcastType_categoryRoleCode_idx"
  ON "NotificationBroadcast"("broadcastType", "categoryRoleCode");

-- AlterTable: NotificationRecord
ALTER TABLE "NotificationRecord"
  ADD COLUMN IF NOT EXISTS "broadcastId" TEXT,
  ADD COLUMN IF NOT EXISTS "roleCode" TEXT,
  ADD COLUMN IF NOT EXISTS "customFields" JSONB,
  ADD COLUMN IF NOT EXISTS "linkUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "createdById" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedById" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "NotificationRecord_roleCode_createdAt_idx"
  ON "NotificationRecord"("roleCode", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'NotificationRecord_broadcastId_fkey'
  ) THEN
    ALTER TABLE "NotificationRecord"
      ADD CONSTRAINT "NotificationRecord_broadcastId_fkey"
      FOREIGN KEY ("broadcastId") REFERENCES "NotificationBroadcast"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
