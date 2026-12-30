-- CreateTable: AiTutorSession (per-student persistent AI Tutor session)
CREATE TABLE IF NOT EXISTS "AiTutorSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL DEFAULT '',
    "chapterTitle" TEXT NOT NULL DEFAULT '',
    "currentTopic" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT 'EN',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "whiteboard" JSONB,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiTutorSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AiTutorMessage
CREATE TABLE IF NOT EXISTS "AiTutorMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiTutorMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AiTutorFlag
CREATE TABLE IF NOT EXISTS "AiTutorFlag" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "messageId" TEXT,
    "userId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT 'Student flagged response',
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiTutorFlag_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "AiTutorSession_userId_chapterId_language_currentTopic_key"
ON "AiTutorSession"("userId", "chapterId", "language", "currentTopic");

CREATE INDEX IF NOT EXISTS "AiTutorSession_userId_updatedAt_idx"
ON "AiTutorSession"("userId", "updatedAt");

CREATE INDEX IF NOT EXISTS "AiTutorSession_chapterId_idx"
ON "AiTutorSession"("chapterId");

CREATE INDEX IF NOT EXISTS "AiTutorMessage_sessionId_createdAt_idx"
ON "AiTutorMessage"("sessionId", "createdAt");

CREATE INDEX IF NOT EXISTS "AiTutorFlag_userId_createdAt_idx"
ON "AiTutorFlag"("userId", "createdAt");

CREATE INDEX IF NOT EXISTS "AiTutorFlag_chapterId_idx"
ON "AiTutorFlag"("chapterId");

-- Foreign Keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'AiTutorMessage_sessionId_fkey'
    ) THEN
        ALTER TABLE "AiTutorMessage"
        ADD CONSTRAINT "AiTutorMessage_sessionId_fkey"
        FOREIGN KEY ("sessionId") REFERENCES "AiTutorSession"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'AiTutorFlag_sessionId_fkey'
    ) THEN
        ALTER TABLE "AiTutorFlag"
        ADD CONSTRAINT "AiTutorFlag_sessionId_fkey"
        FOREIGN KEY ("sessionId") REFERENCES "AiTutorSession"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'AiTutorFlag_messageId_fkey'
    ) THEN
        ALTER TABLE "AiTutorFlag"
        ADD CONSTRAINT "AiTutorFlag_messageId_fkey"
        FOREIGN KEY ("messageId") REFERENCES "AiTutorMessage"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
