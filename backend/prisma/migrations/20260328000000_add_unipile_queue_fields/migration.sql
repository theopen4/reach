-- AlterTable User: add unipileAccountId
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "unipileAccountId" TEXT;

-- AlterTable Conversation: add unipileChatId
ALTER TABLE "Conversation" ADD COLUMN IF NOT EXISTS "unipileChatId" TEXT;

-- AlterTable Message: add unipileMessageId
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "unipileMessageId" TEXT;

-- AlterTable CampaignLead: add workflow tracking fields
ALTER TABLE "CampaignLead" ADD COLUMN IF NOT EXISTS "stepIndex" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "CampaignLead" ADD COLUMN IF NOT EXISTS "nextJobId" TEXT;
ALTER TABLE "CampaignLead" ADD COLUMN IF NOT EXISTS "lastMessageAt" TIMESTAMP(3);
