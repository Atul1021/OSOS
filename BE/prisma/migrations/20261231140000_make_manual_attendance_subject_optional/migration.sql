-- AlterTable
ALTER TABLE "manual_attendance" ALTER COLUMN "subjectId" DROP NOT NULL;

-- CreateIndex (prevent duplicate attendance when subjectId IS NULL / All Subjects)
CREATE UNIQUE INDEX IF NOT EXISTS "manual_attendance_student_school_date_all_subject_key"
ON "manual_attendance"("studentId", "schoolId", "attendanceDate")
WHERE "subjectId" IS NULL;
