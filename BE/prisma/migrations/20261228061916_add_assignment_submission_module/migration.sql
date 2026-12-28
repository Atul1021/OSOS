-- AlterTable
ALTER TABLE "NotificationBroadcast" ADD COLUMN     "createdBy" TEXT,
ADD COLUMN     "updatedBy" TEXT;

-- AlterTable
ALTER TABLE "NotificationRecord" ADD COLUMN     "createdBy" TEXT,
ADD COLUMN     "updatedBy" TEXT;

-- AlterTable
ALTER TABLE "StudentHomework" ADD COLUMN     "description" TEXT,
ADD COLUMN     "submissionMode" TEXT NOT NULL DEFAULT 'BOTH';

-- AlterTable
ALTER TABLE "StudentHomeworkSubmission" ADD COLUMN     "answers" JSONB,
ADD COLUMN     "attachmentMime" TEXT,
ADD COLUMN     "attachmentPath" TEXT,
ADD COLUMN     "attachmentSize" INTEGER,
ADD COLUMN     "draftSavedAt" TIMESTAMP(3),
ADD COLUMN     "submissionMode" TEXT NOT NULL DEFAULT 'HANDWRITTEN',
ALTER COLUMN "responseText" SET DEFAULT '';

-- CreateTable
CREATE TABLE "StudentHomeworkQuestion" (
    "id" TEXT NOT NULL,
    "homeworkId" TEXT NOT NULL,
    "questionType" TEXT NOT NULL DEFAULT 'TEXT',
    "displayOrder" INTEGER NOT NULL DEFAULT 1,
    "prompt" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correctIndex" INTEGER NOT NULL DEFAULT 0,
    "correctIndices" JSONB,
    "expectedAnswer" TEXT,
    "marks" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentHomeworkQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentHomeworkHistory" (
    "id" TEXT NOT NULL,
    "homeworkId" TEXT NOT NULL,
    "submissionId" TEXT,
    "userId" TEXT NOT NULL,
    "studentId" TEXT,
    "action" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "marksAwarded" INTEGER,
    "feedback" TEXT,
    "actorUserId" TEXT,
    "actorRole" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentHomeworkHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentHomeworkQuestion_homeworkId_displayOrder_idx" ON "StudentHomeworkQuestion"("homeworkId", "displayOrder");

-- CreateIndex
CREATE INDEX "StudentHomeworkHistory_homeworkId_userId_createdAt_idx" ON "StudentHomeworkHistory"("homeworkId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "StudentHomeworkHistory_submissionId_createdAt_idx" ON "StudentHomeworkHistory"("submissionId", "createdAt");

-- AddForeignKey
ALTER TABLE "StudentHomeworkQuestion" ADD CONSTRAINT "StudentHomeworkQuestion_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES "StudentHomework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentHomeworkHistory" ADD CONSTRAINT "StudentHomeworkHistory_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES "StudentHomework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentHomeworkHistory" ADD CONSTRAINT "StudentHomeworkHistory_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "StudentHomeworkSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;
