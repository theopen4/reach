-- Reach: Add DevSecOps fields to Lead and User models
-- Idempotent migration

ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "techStack"        TEXT,
  ADD COLUMN IF NOT EXISTS "complianceNeeds"  TEXT,
  ADD COLUMN IF NOT EXISTS "securityMaturity" TEXT;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "linkedinId"        TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS "services"          TEXT,
  ADD COLUMN IF NOT EXISTS "outreachTone"      TEXT DEFAULT 'expert',
  ADD COLUMN IF NOT EXISTS "dailyLimitDefault" INTEGER DEFAULT 15,
  ADD COLUMN IF NOT EXISTS "resetToken"        TEXT,
  ADD COLUMN IF NOT EXISTS "resetTokenExpiry"  TIMESTAMP(3);
