-- AlterTable
ALTER TABLE "Block" ADD COLUMN     "lgdCode" TEXT,
ADD COLUMN     "nameOdia" TEXT;

-- AlterTable
ALTER TABLE "District" ADD COLUMN     "lgdCode" TEXT,
ADD COLUMN     "nameOdia" TEXT;

-- AlterTable
ALTER TABLE "State" ADD COLUMN     "lgdCode" TEXT,
ADD COLUMN     "nameOdia" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Block_lgdCode_key" ON "Block"("lgdCode");

-- CreateIndex
CREATE UNIQUE INDEX "District_lgdCode_key" ON "District"("lgdCode");

-- CreateIndex
CREATE UNIQUE INDEX "State_lgdCode_key" ON "State"("lgdCode");

