-- CreateTable: ContentItemProgress (SCORM 1.2 / 2004 resume & playback tracking)
CREATE TABLE IF NOT EXISTS "ContentItemProgress" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "studentId" TEXT,
    "scormVersion" TEXT NOT NULL DEFAULT 'SCORM_1_2',
    "lessonLocation" TEXT NOT NULL DEFAULT '',
    "lessonStatus" TEXT NOT NULL DEFAULT 'not attempted',
    "suspendData" TEXT NOT NULL DEFAULT '',
    "scoreRaw" DOUBLE PRECISION,
    "lastPositionSec" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maxPositionSec" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "durationSec" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "progressPct" INTEGER NOT NULL DEFAULT 0,
    "sessionTimeSec" INTEGER NOT NULL DEFAULT 0,
    "totalTimeSec" INTEGER NOT NULL DEFAULT 0,
    "exitReason" TEXT NOT NULL DEFAULT '',
    "completedAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentItemProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ContentItemProgress_contentItemId_userId_key"
ON "ContentItemProgress"("contentItemId", "userId");

CREATE INDEX IF NOT EXISTS "ContentItemProgress_userId_lessonStatus_idx"
ON "ContentItemProgress"("userId", "lessonStatus");

CREATE INDEX IF NOT EXISTS "ContentItemProgress_contentItemId_idx"
ON "ContentItemProgress"("contentItemId");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ContentItemProgress_contentItemId_fkey'
    ) THEN
        ALTER TABLE "ContentItemProgress"
        ADD CONSTRAINT "ContentItemProgress_contentItemId_fkey"
        FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
