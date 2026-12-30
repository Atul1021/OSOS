-- CreateTable
CREATE TABLE "bse_mapping" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "usid" TEXT NOT NULL,
    "bseRollNo" TEXT NOT NULL,
    "academicSessionId" TEXT,
    "schoolId" TEXT,
    "districtId" TEXT,
    "blockId" TEXT,
    "mappedById" TEXT,
    "mappedByName" TEXT,
    "remarks" TEXT,
    "mappedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,
    "updatedBy" TEXT,

    CONSTRAINT "bse_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bse_mapping_history" (
    "id" TEXT NOT NULL,
    "bseMappingId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "usid" TEXT NOT NULL,
    "previousRollNo" TEXT,
    "newRollNo" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changedById" TEXT,
    "changedByName" TEXT,
    "changedByRole" TEXT,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bse_mapping_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bse_mapping_studentId_key" ON "bse_mapping"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "bse_mapping_usid_key" ON "bse_mapping"("usid");

-- CreateIndex
CREATE UNIQUE INDEX "bse_mapping_bseRollNo_key" ON "bse_mapping"("bseRollNo");

-- CreateIndex
CREATE INDEX "bse_mapping_academicSessionId_idx" ON "bse_mapping"("academicSessionId");

-- CreateIndex
CREATE INDEX "bse_mapping_districtId_blockId_schoolId_idx" ON "bse_mapping"("districtId", "blockId", "schoolId");

-- CreateIndex
CREATE INDEX "bse_mapping_usid_idx" ON "bse_mapping"("usid");

-- CreateIndex
CREATE INDEX "bse_mapping_history_bseMappingId_createdAt_idx" ON "bse_mapping_history"("bseMappingId", "createdAt");

-- CreateIndex
CREATE INDEX "bse_mapping_history_studentId_createdAt_idx" ON "bse_mapping_history"("studentId", "createdAt");

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_academicSessionId_fkey" FOREIGN KEY ("academicSessionId") REFERENCES "AcademicSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping" ADD CONSTRAINT "bse_mapping_mappedById_fkey" FOREIGN KEY ("mappedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping_history" ADD CONSTRAINT "bse_mapping_history_bseMappingId_fkey" FOREIGN KEY ("bseMappingId") REFERENCES "bse_mapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping_history" ADD CONSTRAINT "bse_mapping_history_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bse_mapping_history" ADD CONSTRAINT "bse_mapping_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
