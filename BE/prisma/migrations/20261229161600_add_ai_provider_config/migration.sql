-- CreateTable: AiProviderConfig (multi-provider AI keys, models & service routing)
CREATE TABLE IF NOT EXISTS "AiProviderConfig" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "serviceType" TEXT NOT NULL DEFAULT 'TUTOR_LLM',
    "model" TEXT NOT NULL,
    "baseUrl" TEXT,
    "apiKeyEncrypted" TEXT,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
    "maxTokens" INTEGER NOT NULL DEFAULT 2048,
    "systemPrompt" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastTestedAt" TIMESTAMP(3),
    "lastTestStatus" TEXT,
    "lastTestMessage" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiProviderConfig_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AiProviderConfig_serviceType_isActive_idx"
ON "AiProviderConfig"("serviceType", "isActive");

CREATE INDEX IF NOT EXISTS "AiProviderConfig_provider_idx"
ON "AiProviderConfig"("provider");
