-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- Step 1: Add nullable ownership columns so existing rows are preserved.
ALTER TABLE "UserProfile" ADD COLUMN "userId" TEXT;
ALTER TABLE "Workout" ADD COLUMN "userId" TEXT;

-- Step 2: Backfill any legacy single-user data onto a placeholder account so
-- no existing profile/workout rows are lost. The placeholder is only used to
-- preserve old data during rollout; it has an unusable password and email.
INSERT INTO "User" ("id", "email", "passwordHash", "createdAt", "updatedAt")
SELECT 'legacy-data-owner', 'legacy-data-owner@local.invalid', '$2a$12$000000000000000000000000000000000000000000000000000u', NOW(), NOW()
WHERE EXISTS (SELECT 1 FROM "UserProfile" WHERE "userId" IS NULL)
   OR EXISTS (SELECT 1 FROM "Workout" WHERE "userId" IS NULL);

UPDATE "UserProfile" SET "userId" = 'legacy-data-owner' WHERE "userId" IS NULL;
UPDATE "Workout" SET "userId" = 'legacy-data-owner' WHERE "userId" IS NULL;

-- Step 3: Enforce ownership.
ALTER TABLE "UserProfile" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "Workout" ALTER COLUMN "userId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "Workout_userId_idx" ON "Workout"("userId");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workout" ADD CONSTRAINT "Workout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;