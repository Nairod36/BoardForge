CREATE TABLE "SavedModel" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "entity" JSONB NOT NULL,
    CONSTRAINT "SavedModel_pkey" PRIMARY KEY ("ownerId","id"),
    CONSTRAINT "SavedModel_ownerId_fkey" FOREIGN KEY ("ownerId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
