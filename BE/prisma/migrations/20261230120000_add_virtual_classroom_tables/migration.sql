-- CreateTable
CREATE TABLE "virtual_classroom_sessions" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "courseId" TEXT,
    "gradeId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "schoolId" TEXT,
    "academicSessionId" TEXT,
    "sessionDate" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "meetingUrl" TEXT NOT NULL,
    "hostStartUrl" TEXT,
    "externalMeetingId" TEXT,
    "passcode" TEXT,
    "generationMode" TEXT NOT NULL DEFAULT 'AUTO_API',
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "hostUserId" TEXT,
    "hostName" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "virtual_classroom_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "virtual_classroom_attendance" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "studentId" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'WEB',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "durationMinutes" INTEGER,
    "syncSource" TEXT NOT NULL DEFAULT 'PORTAL_JOIN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "virtual_classroom_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vc_provider_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "accountEmail" TEXT,
    "accessTokenEncrypted" TEXT,
    "refreshTokenEncrypted" TEXT,
    "expiresAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vc_provider_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "virtual_classroom_sessions_sessionDate_status_idx" ON "virtual_classroom_sessions"("sessionDate", "status");

-- CreateIndex
CREATE INDEX "virtual_classroom_sessions_gradeId_subjectId_status_idx" ON "virtual_classroom_sessions"("gradeId", "subjectId", "status");

-- CreateIndex
CREATE INDEX "virtual_classroom_sessions_courseId_status_idx" ON "virtual_classroom_sessions"("courseId", "status");

-- CreateIndex
CREATE INDEX "virtual_classroom_sessions_schoolId_status_idx" ON "virtual_classroom_sessions"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "virtual_classroom_attendance_sessionId_userId_key" ON "virtual_classroom_attendance"("sessionId", "userId");

-- CreateIndex
CREATE INDEX "virtual_classroom_attendance_studentId_joinedAt_idx" ON "virtual_classroom_attendance"("studentId", "joinedAt");

-- CreateIndex
CREATE UNIQUE INDEX "vc_provider_connections_userId_provider_key" ON "vc_provider_connections"("userId", "provider");

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_academicSessionId_fkey" FOREIGN KEY ("academicSessionId") REFERENCES "AcademicSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_sessions" ADD CONSTRAINT "virtual_classroom_sessions_hostUserId_fkey" FOREIGN KEY ("hostUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_attendance" ADD CONSTRAINT "virtual_classroom_attendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "virtual_classroom_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "virtual_classroom_attendance" ADD CONSTRAINT "virtual_classroom_attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vc_provider_connections" ADD CONSTRAINT "vc_provider_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
