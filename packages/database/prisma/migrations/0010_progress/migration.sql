-- Account level (global XP) and one level per game, earned at the end of online games.

ALTER TABLE "User" ADD COLUMN "xp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD CONSTRAINT non_negative_xp CHECK ("xp" >= 0);

CREATE TABLE "GameProgress" (
    "userId" TEXT NOT NULL,
    "gameKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "played" INTEGER NOT NULL DEFAULT 0,
    "won" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GameProgress_pkey" PRIMARY KEY ("userId", "gameKey")
);
CREATE INDEX "GameProgress_gameKey_xp_idx" ON "GameProgress"("gameKey", "xp");
ALTER TABLE "GameProgress" ADD CONSTRAINT "GameProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every finished game an account took part in, rewarded or not (daily cap).
CREATE TABLE "PlayRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameKey" TEXT NOT NULL,
    "won" BOOLEAN NOT NULL,
    "players" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "rewarded" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlayRecord_userId_createdAt_idx" ON "PlayRecord"("userId", "createdAt");
ALTER TABLE "PlayRecord" ADD CONSTRAINT "PlayRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Single-use proof that a room connection belongs to a signed-in account. Only the hash is stored.
CREATE TABLE "PlayTicket" (
    "hash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayTicket_pkey" PRIMARY KEY ("hash")
);
CREATE INDEX "PlayTicket_expires_idx" ON "PlayTicket"("expires");
ALTER TABLE "PlayTicket" ADD CONSTRAINT "PlayTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Setting" ("key", "value", "updatedAt") VALUES
  ('progress', '{"enabled": true, "minPlayers": 2, "playXp": 20, "winXp": 30, "playPoints": 5, "winPoints": 10, "dailyGames": 20}', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- The game server's role cannot read accounts. These two functions are its only way in.
CREATE FUNCTION claim_play_ticket(p_hash TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  found_user TEXT;
  utc TIMESTAMP := now() AT TIME ZONE 'UTC';
BEGIN
  -- Prisma stores timestamps in UTC without a zone: compare in UTC whatever the server zone.
  DELETE FROM "PlayTicket" WHERE "expires" < utc - interval '1 hour';
  DELETE FROM "PlayTicket" WHERE "hash" = p_hash AND "expires" > utc RETURNING "userId" INTO found_user;
  RETURN found_user;
END;
$$;

CREATE FUNCTION record_play(p_user TEXT, p_release TEXT, p_won BOOLEAN, p_players INTEGER) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s JSONB;
  rel RECORD;
  game_key TEXT;
  today INTEGER;
  gain_xp INTEGER;
  gain_points INTEGER;
  bonus INTEGER;
  balance INTEGER;
  total_xp INTEGER;
  game_xp INTEGER;
  utc TIMESTAMP := now() AT TIME ZONE 'UTC';
BEGIN
  SELECT "value" INTO s FROM "Setting" WHERE "key" = 'progress';
  IF s IS NULL OR NOT COALESCE((s->>'enabled')::BOOLEAN, false) THEN RETURN NULL; END IF;
  IF p_players < COALESCE((s->>'minPlayers')::INTEGER, 2) THEN RETURN NULL; END IF;
  -- Only published, playable games count: a private draft could be built to end in one move.
  SELECT "id", "name", "catalogEdition" INTO rel FROM "Release"
    WHERE "id" = p_release AND NOT "hidden" AND "visibility" = 'public';
  IF NOT FOUND THEN RETURN NULL; END IF;
  game_key := COALESCE(rel."catalogEdition", rel."id");
  -- Serialise rewards per account so the daily cap holds under concurrent games.
  PERFORM 1 FROM "User" WHERE "id" = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) INTO today FROM "PlayRecord"
    WHERE "userId" = p_user AND "rewarded" AND "createdAt" >= date_trunc('day', utc);
  IF today >= COALESCE((s->>'dailyGames')::INTEGER, 20) THEN
    INSERT INTO "PlayRecord" ("id", "userId", "gameKey", "won", "players", "xp", "points", "rewarded", "createdAt")
      VALUES (gen_random_uuid()::TEXT, p_user, game_key, p_won, p_players, 0, 0, false, utc);
    RETURN jsonb_build_object('capped', true, 'game', rel."name");
  END IF;
  gain_xp := COALESCE((s->>'playXp')::INTEGER, 0) + CASE WHEN p_won THEN COALESCE((s->>'winXp')::INTEGER, 0) ELSE 0 END;
  gain_points := COALESCE((s->>'playPoints')::INTEGER, 0) + CASE WHEN p_won THEN COALESCE((s->>'winPoints')::INTEGER, 0) ELSE 0 END;
  SELECT g."bonusPercent" INTO bonus FROM "User" u JOIN "Grade" g ON g."id" = u."gradeId"
    WHERE u."id" = p_user AND (u."gradeExpires" IS NULL OR u."gradeExpires" > utc);
  gain_points := floor(gain_points * (100 + COALESCE(bonus, 0)) / 100.0);
  UPDATE "User" SET "xp" = "xp" + gain_xp, "points" = "points" + gain_points
    WHERE "id" = p_user RETURNING "points", "xp" INTO balance, total_xp;
  IF gain_points > 0 THEN
    INSERT INTO "PointsEntry" ("id", "userId", "delta", "balance", "reason", "note", "createdAt")
      VALUES (gen_random_uuid()::TEXT, p_user, gain_points, balance, 'play', left(rel."name", 200), utc);
  END IF;
  INSERT INTO "GameProgress" ("userId", "gameKey", "name", "xp", "played", "won", "updatedAt")
    VALUES (p_user, game_key, rel."name", gain_xp, 1, CASE WHEN p_won THEN 1 ELSE 0 END, utc)
    ON CONFLICT ("userId", "gameKey") DO UPDATE SET
      "xp" = "GameProgress"."xp" + EXCLUDED."xp",
      "played" = "GameProgress"."played" + 1,
      "won" = "GameProgress"."won" + EXCLUDED."won",
      "name" = EXCLUDED."name",
      "updatedAt" = utc
    RETURNING "xp" INTO game_xp;
  INSERT INTO "PlayRecord" ("id", "userId", "gameKey", "won", "players", "xp", "points", "rewarded", "createdAt")
    VALUES (gen_random_uuid()::TEXT, p_user, game_key, p_won, p_players, gain_xp, gain_points, true, utc);
  RETURN jsonb_build_object(
    'game', rel."name", 'won', p_won, 'xp', gain_xp, 'points', gain_points,
    'totalXp', total_xp, 'gameXp', game_xp, 'beforeXp', total_xp - gain_xp, 'beforeGameXp', game_xp - gain_xp
  );
END;
$$;

REVOKE ALL ON FUNCTION claim_play_ticket(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION record_play(TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC;
