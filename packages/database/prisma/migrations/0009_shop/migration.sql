-- Grades, points, cosmetic ownership and the shop catalogue. The shop starts disabled.

CREATE TABLE "Grade" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#8759f4',
    "rank" INTEGER NOT NULL DEFAULT 0,
    "bonusPercent" INTEGER NOT NULL DEFAULT 0,
    "dailyBonus" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Grade_pkey" PRIMARY KEY ("id"),
    CONSTRAINT valid_grade_id CHECK ("id" ~ '^[a-z0-9-]{2,32}$'),
    CONSTRAINT valid_grade_color CHECK ("color" ~ '^#[0-9a-fA-F]{6}$'),
    CONSTRAINT valid_grade_perks CHECK ("bonusPercent" BETWEEN 0 AND 1000 AND "dailyBonus" BETWEEN 0 AND 100000)
);

ALTER TABLE "User" ADD COLUMN "points" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "gradeId" TEXT;
ALTER TABLE "User" ADD COLUMN "gradeExpires" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "dailyClaimedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD CONSTRAINT non_negative_points CHECK ("points" >= 0);
ALTER TABLE "User" ADD CONSTRAINT "User_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "User_gradeId_idx" ON "User"("gradeId");

-- Every balance change is recorded with its reason and, for manual changes, the administrator.
CREATE TABLE "PointsEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "balance" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PointsEntry_pkey" PRIMARY KEY ("id"),
    CONSTRAINT valid_points_reason CHECK ("reason" IN ('admin', 'daily', 'play', 'purchase', 'shop', 'refund'))
);
CREATE INDEX "PointsEntry_userId_createdAt_idx" ON "PointsEntry"("userId", "createdAt");
ALTER TABLE "PointsEntry" ADD CONSTRAINT "PointsEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A cosmetic key is "slot:option", for example "hat:crown" or "animal:panda".
-- Cosmetics without a row here stay free for everyone.
CREATE TABLE "LockedCosmetic" (
    "key" TEXT NOT NULL,
    "gradeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LockedCosmetic_pkey" PRIMARY KEY ("key"),
    CONSTRAINT valid_cosmetic_key CHECK ("key" ~ '^[a-z]+:[a-z0-9-]+$')
);

CREATE TABLE "OwnedCosmetic" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OwnedCosmetic_pkey" PRIMARY KEY ("userId", "key"),
    CONSTRAINT valid_owned_source CHECK ("source" IN ('admin', 'shop', 'purchase'))
);
ALTER TABLE "OwnedCosmetic" ADD CONSTRAINT "OwnedCosmetic_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- kind grade: grants gradeId for durationDays (null = permanent), paid with points.
-- kind cosmetic: grants cosmeticKey, paid with points.
-- kind points: grants points, paid in real money (priceCents) once a payment provider is set up.
CREATE TABLE "ShopItem" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "pricePoints" INTEGER,
    "priceCents" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "gradeId" TEXT,
    "durationDays" INTEGER,
    "cosmeticKey" TEXT,
    "points" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT valid_shop_item CHECK (
      COALESCE(
        ("kind" = 'grade' AND "gradeId" IS NOT NULL AND "pricePoints" >= 0) OR
        ("kind" = 'cosmetic' AND "cosmeticKey" IS NOT NULL AND "pricePoints" >= 0) OR
        ("kind" = 'points' AND "points" > 0 AND "priceCents" > 0),
        false)
    ),
    CONSTRAINT valid_shop_duration CHECK ("durationDays" IS NULL OR "durationDays" BETWEEN 1 AND 3650)
);
ALTER TABLE "ShopItem" ADD CONSTRAINT "ShopItem_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "ShopItem_active_sort_idx" ON "ShopItem"("active", "sort");

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);
INSERT INTO "Setting" ("key", "value", "updatedAt") VALUES
  ('shop', '{"enabled": false, "dailyPoints": 0}', CURRENT_TIMESTAMP);
