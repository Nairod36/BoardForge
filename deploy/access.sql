-- Run only as the database administrator, after Prisma migrations.
\set ON_ERROR_STOP on
\getenv api_password API_PASSWORD
\getenv room_password ROOM_PASSWORD
BEGIN;
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'boardforge') THEN
    CREATE ROLE boardforge LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'room_reader') THEN
    CREATE ROLE room_reader LOGIN;
  END IF;
END
$roles$;
ALTER ROLE boardforge PASSWORD :'api_password';
ALTER ROLE room_reader PASSWORD :'room_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO boardforge, room_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON "User", "Session", "Account", "Verification",
  "Project", "Release", "Report", "Review", "Gem", "SavedModel" TO boardforge;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO boardforge;
GRANT SELECT, INSERT, UPDATE, DELETE ON "PersonalSalon" TO boardforge;
GRANT SELECT, INSERT, UPDATE, DELETE ON "RoomPresence", "RoomRequest" TO boardforge;
GRANT SELECT, INSERT, UPDATE, DELETE ON "RoomPresence" TO room_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Friendship", "SocialBlock", "DirectMessage",
  "SocialPost", "SocialLike", "SocialReport" TO boardforge;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Grade", "PointsEntry", "LockedCosmetic",
  "OwnedCosmetic", "ShopItem", "Setting" TO boardforge;
GRANT SELECT, INSERT, UPDATE, DELETE ON "GameProgress", "PlayRecord", "PlayTicket" TO boardforge;
-- The game server never reads accounts: it redeems tickets and records results through these functions.
GRANT EXECUTE ON FUNCTION claim_play_ticket(TEXT) TO room_reader;
GRANT EXECUTE ON FUNCTION record_play(TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) TO room_reader;
GRANT SELECT (id, decor, "passHash", expires), UPDATE (decor, "passHash") ON "PersonalSalon" TO room_reader;
GRANT SELECT (id, definition, hidden, visibility, "catalogEdition") ON "Release" TO room_reader;
ALTER TABLE "Release" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api_access ON "Release";
CREATE POLICY api_access ON "Release" TO boardforge USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS playable_only ON "Release";
CREATE POLICY playable_only ON "Release" FOR SELECT TO room_reader
  USING (NOT hidden AND visibility IN ('public', 'unlisted'));
COMMIT;
