-- CreateTable
CREATE TABLE IF NOT EXISTS "AiTutorCharacter" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleLabel" TEXT NOT NULL DEFAULT 'Class X Teacher',
    "mode" TEXT NOT NULL DEFAULT 'ANIMATED_FRAMES',
    "idleImageUrl" TEXT NOT NULL,
    "blinkImageUrl" TEXT,
    "talkImageUrl" TEXT,
    "riveUrl" TEXT,
    "pointerTipX" DOUBLE PRECISION NOT NULL DEFAULT 10.6,
    "pointerTipY" DOUBLE PRECISION NOT NULL DEFAULT 23.0,
    "voiceRate" DOUBLE PRECISION NOT NULL DEFAULT 0.95,
    "voicePitch" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "voiceGender" TEXT NOT NULL DEFAULT 'FEMALE',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiTutorCharacter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AiTutorCharacter_isActive_isDefault_idx" ON "AiTutorCharacter"("isActive", "isDefault");
