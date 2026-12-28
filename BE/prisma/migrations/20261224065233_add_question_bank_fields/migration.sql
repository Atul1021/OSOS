-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "chapterId" TEXT,
ADD COLUMN     "createdBy" TEXT,
ADD COLUMN     "gradeId" TEXT,
ADD COLUMN     "subjectId" TEXT;

-- AlterTable
ALTER TABLE "QuestionBank" ADD COLUMN     "createdBy" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "gradeId" TEXT,
ADD COLUMN     "subjectId" TEXT;

-- AlterTable
ALTER TABLE "QuestionVersion" ADD COLUMN     "explanation" TEXT,
ADD COLUMN     "marks" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "StudentQuizQuestion" ADD COLUMN     "sourceQuestionId" TEXT;

-- CreateIndex
CREATE INDEX "Question_questionBankId_status_idx" ON "Question"("questionBankId", "status");

-- CreateIndex
CREATE INDEX "Question_gradeId_subjectId_idx" ON "Question"("gradeId", "subjectId");

-- AddForeignKey
ALTER TABLE "QuestionBank" ADD CONSTRAINT "QuestionBank_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionBank" ADD CONSTRAINT "QuestionBank_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "SyllabusChapter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
