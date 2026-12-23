-- AlterTable
ALTER TABLE "School"
ADD COLUMN "centreCode" TEXT,
ADD COLUMN "bseCode" TEXT,
ADD COLUMN "managementType" TEXT,
ADD COLUMN "addressLine" TEXT,
ADD COLUMN "pinCode" TEXT,
ADD COLUMN "coordinatorName" TEXT,
ADD COLUMN "coordinatorPhone" TEXT,
ADD COLUMN "headGovtIdType" TEXT,
ADD COLUMN "headGovtIdMasked" TEXT,
ADD COLUMN "headGovtIdEncrypted" TEXT,
ADD COLUMN "headGovtIdHash" TEXT,
ADD COLUMN "readinessDetails" JSONB,
ADD COLUMN "documents" JSONB,
ADD COLUMN "customFields" JSONB;

-- CreateIndex
CREATE UNIQUE INDEX "School_centreCode_key" ON "School"("centreCode");
