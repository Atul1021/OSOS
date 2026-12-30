-- AlterTable
ALTER TABLE "AiTutorMessage" ADD COLUMN IF NOT EXISTS "sources" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ContentTextChunk" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "pageNumber" INTEGER NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentTextChunk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ContentTextChunk_contentItemId_pageNumber_idx" ON "ContentTextChunk"("contentItemId", "pageNumber");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ContentTextChunk_contentItemId_fkey'
    ) THEN
        ALTER TABLE "ContentTextChunk"
        ADD CONSTRAINT "ContentTextChunk_contentItemId_fkey"
        FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
