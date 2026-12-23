-- CreateTable
CREATE TABLE "RegistrationFormConfig" (
    "id" TEXT NOT NULL,
    "formType" TEXT NOT NULL,
    "fields" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegistrationFormConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RegistrationFormConfig_formType_key" ON "RegistrationFormConfig"("formType");

