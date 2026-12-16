ALTER TABLE "User" ADD COLUMN "privateRoom" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "lastSeen" TIMESTAMP(3);
ALTER TABLE "Friendship" ADD COLUMN "senderClose" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "recipientClose" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "RoomPresence" (
 "socket" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "roomId" TEXT NOT NULL, "name" TEXT NOT NULL, "listed" BOOLEAN NOT NULL,
 "host" BOOLEAN NOT NULL, "expires" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "RoomPresence_userId_expires_idx" ON "RoomPresence"("userId","expires");
CREATE INDEX "RoomPresence_expires_idx" ON "RoomPresence"("expires");
CREATE TABLE "RoomRequest" (
 "pair" TEXT NOT NULL REFERENCES "Friendship"("pair") ON DELETE CASCADE ON UPDATE CASCADE,
 "guest" TEXT NOT NULL, "socket" TEXT NOT NULL REFERENCES "RoomPresence"("socket") ON DELETE CASCADE ON UPDATE CASCADE,
 "accepted" BOOLEAN NOT NULL DEFAULT false, "expires" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("pair", "guest")
);
ALTER TABLE "PersonalSalon" ADD COLUMN "shelf" JSONB;
