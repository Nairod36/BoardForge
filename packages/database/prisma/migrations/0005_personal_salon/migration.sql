CREATE TABLE "PersonalSalon" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "decor" JSONB NOT NULL,
  "passHash" TEXT,
  "expires" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalSalon_id_check" CHECK ("id" ~ '^[a-f0-9]{18}$')
);
