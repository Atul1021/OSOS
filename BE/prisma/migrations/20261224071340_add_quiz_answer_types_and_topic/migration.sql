-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "topicId" TEXT;

-- AlterTable
ALTER TABLE "QuestionVersion" ADD COLUMN     "correctIndices" JSONB,
ADD COLUMN     "expectedAnswer" TEXT,
ADD COLUMN     "questionType" TEXT NOT NULL DEFAULT 'SINGLE_CHOICE';

-- AlterTable
ALTER TABLE "StudentQuiz" ADD COLUMN     "topicId" TEXT;

-- AlterTable
ALTER TABLE "StudentQuizQuestion" ADD COLUMN     "correctIndices" JSONB,
ADD COLUMN     "expectedAnswer" TEXT,
ADD COLUMN     "questionType" TEXT NOT NULL DEFAULT 'SINGLE_CHOICE';

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "SyllabusTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentQuiz" ADD CONSTRAINT "StudentQuiz_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "SyllabusTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;
