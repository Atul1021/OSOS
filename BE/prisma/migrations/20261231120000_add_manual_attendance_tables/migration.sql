-- CreateTable
CREATE TABLE "manual_attendance" (
    "id" TEXT NOT NULL,
    "academicSessionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "districtId" TEXT,
    "blockId" TEXT,
    "gradeId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "usid" TEXT NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "markedById" TEXT,
    "markedByName" TEXT,
    "updatedById" TEXT,
    "updatedByName" TEXT,
    "entryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manual_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manual_attendance_history" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "usid" TEXT NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "previousStatus" TEXT,
    "newStatus" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changedById" TEXT,
    "changedByName" TEXT,
    "changedByRole" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "manual_attendance_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "manual_attendance_studentId_schoolId_subjectId_attendanceDate_key" ON "manual_attendance"("studentId", "schoolId", "subjectId", "attendanceDate");

-- CreateIndex
CREATE INDEX "manual_attendance_academicSessionId_schoolId_gradeId_subjectId_idx" ON "manual_attendance"("academicSessionId", "schoolId", "gradeId", "subjectId", "attendanceDate");

-- CreateIndex
CREATE INDEX "manual_attendance_studentId_attendanceDate_idx" ON "manual_attendance"("studentId", "attendanceDate");

-- CreateIndex
CREATE INDEX "manual_attendance_history_attendanceId_createdAt_idx" ON "manual_attendance_history"("attendanceId", "createdAt");

-- CreateIndex
CREATE INDEX "manual_attendance_history_studentId_attendanceDate_idx" ON "manual_attendance_history"("studentId", "attendanceDate");

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_academicSessionId_fkey" FOREIGN KEY ("academicSessionId") REFERENCES "AcademicSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance" ADD CONSTRAINT "manual_attendance_markedById_fkey" FOREIGN KEY ("markedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance_history" ADD CONSTRAINT "manual_attendance_history_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "manual_attendance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance_history" ADD CONSTRAINT "manual_attendance_history_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manual_attendance_history" ADD CONSTRAINT "manual_attendance_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
