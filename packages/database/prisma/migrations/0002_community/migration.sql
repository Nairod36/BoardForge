-- AlterTable
ALTER TABLE "User" ADD COLUMN     "alias" TEXT,
ADD COLUMN     "bio" TEXT;

-- CreateTable
CREATE TABLE "Release" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "tags" TEXT[],
    "duration" INTEGER NOT NULL,
    "players" INTEGER NOT NULL,
    "manual" TEXT NOT NULL,
    "credits" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "visibility" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Release_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "releaseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "favorite" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "comment" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("releaseId","userId")
);

-- CreateTable
CREATE TABLE "Report" (
    "releaseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("releaseId","userId")
);

-- CreateIndex
CREATE INDEX "Release_ownerId_createdAt_idx" ON "Release"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "Release_visibility_hidden_createdAt_idx" ON "Release"("visibility", "hidden", "createdAt");

-- CreateIndex
CREATE INDEX "Review_userId_favorite_idx" ON "Review"("userId", "favorite");

-- AddForeignKey
ALTER TABLE "Release" ADD CONSTRAINT "Release_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Moderation only changes discoverability. A revision always receives a new UUID.
CREATE FUNCTION check_release() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) - 'hidden') IS DISTINCT FROM (to_jsonb(OLD) - 'hidden') THEN
    RAISE EXCEPTION 'Immutable game version';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER immutable_release BEFORE UPDATE ON "Release"
FOR EACH ROW EXECUTE FUNCTION check_release();
ALTER TABLE "Review" ADD CONSTRAINT valid_rating CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE "Release" ADD CONSTRAINT valid_visibility CHECK (visibility IN ('public','unlisted','private'));
