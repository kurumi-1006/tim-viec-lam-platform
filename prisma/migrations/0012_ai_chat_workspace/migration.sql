CREATE TYPE "AiChatMessageRole" AS ENUM ('USER', 'ASSISTANT');
CREATE TYPE "AiChatFeedback" AS ENUM ('HELPFUL', 'NOT_HELPFUL');
CREATE TYPE "AiChatAnswerSource" AS ENUM ('MODEL', 'SYSTEM');

CREATE TABLE "AiChatConversation" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "mode" "AccountMode" NOT NULL,
  "title" VARCHAR(160) NOT NULL DEFAULT 'Cuộc trò chuyện mới',
  "nextSequence" INTEGER NOT NULL DEFAULT 1,
  "generationLockedUntil" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "AiChatConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiChatMessage" (
  "id" UUID NOT NULL,
  "conversationId" UUID NOT NULL,
  "sequence" INTEGER NOT NULL,
  "role" "AiChatMessageRole" NOT NULL,
  "body" TEXT NOT NULL,
  "feedback" "AiChatFeedback",
  "source" "AiChatAnswerSource",
  "suggestions" JSONB,
  "relatedJobs" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiChatMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiChatRateLimit" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "windowStart" TIMESTAMPTZ(3) NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "AiChatRateLimit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiChatMessage_conversationId_sequence_key"
  ON "AiChatMessage"("conversationId", "sequence");
CREATE UNIQUE INDEX "AiChatRateLimit_userId_key"
  ON "AiChatRateLimit"("userId");
CREATE INDEX "AiChatConversation_userId_mode_updatedAt_idx"
  ON "AiChatConversation"("userId", "mode", "updatedAt");
CREATE INDEX "AiChatMessage_conversationId_createdAt_idx"
  ON "AiChatMessage"("conversationId", "createdAt");
CREATE INDEX "AiChatRateLimit_windowStart_idx"
  ON "AiChatRateLimit"("windowStart");

ALTER TABLE "AiChatConversation"
  ADD CONSTRAINT "AiChatConversation_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiChatMessage"
  ADD CONSTRAINT "AiChatMessage_conversationId_fkey"
  FOREIGN KEY ("conversationId") REFERENCES "AiChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiChatRateLimit"
  ADD CONSTRAINT "AiChatRateLimit_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
