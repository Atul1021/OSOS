-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "addressLine" TEXT,
ADD COLUMN     "blockId" TEXT,
ADD COLUMN     "bseRollNo" TEXT,
ADD COLUMN     "courseLevel" TEXT,
ADD COLUMN     "dateOfBirth" TIMESTAMP(3),
ADD COLUMN     "districtId" TEXT,
ADD COLUMN     "fatherName" TEXT,
ADD COLUMN     "guardianName" TEXT,
ADD COLUMN     "isPwd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastQualification" TEXT,
ADD COLUMN     "motherName" TEXT,
ADD COLUMN     "pinCode" TEXT,
ADD COLUMN     "preferredMedium" TEXT,
ADD COLUMN     "pwdCategory" TEXT,
ADD COLUMN     "socialCategory" TEXT,
ADD COLUMN     "stateId" TEXT,
ADD COLUMN     "usid" TEXT;

-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "middleName" TEXT;

-- CreateTable
CREATE TABLE "StudentIdentityDocument" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "docCategory" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "idNumberEncrypted" TEXT,
    "idNumberMasked" TEXT,
    "idNumberHash" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentIdentityDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentIdentityDocument_studentId_docType_idx" ON "StudentIdentityDocument"("studentId", "docType");

-- CreateIndex
CREATE INDEX "StudentIdentityDocument_idNumberHash_idx" ON "StudentIdentityDocument"("idNumberHash");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_usid_key" ON "StudentProfile"("usid");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_bseRollNo_key" ON "StudentProfile"("bseRollNo");

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "State"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentIdentityDocument" ADD CONSTRAINT "StudentIdentityDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

