-- Computer players: games against bots count, with a reduced share of the rewards.
ALTER TABLE "PlayRecord" ADD COLUMN "bots" INTEGER NOT NULL DEFAULT 0;
UPDATE "Setting" SET "value" = "value" || '{"botPercent": 50}'::jsonb
  WHERE "key" = 'progress' AND NOT ("value" ? 'botPercent');

DROP FUNCTION IF EXISTS record_play(TEXT, TEXT, BOOLEAN, INTEGER);
CREATE FUNCTION record_play(p_user TEXT, p_release TEXT, p_won BOOLEAN, p_players INTEGER, p_bots INTEGER) RETURNS JSONB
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
  share INTEGER;
  seated INTEGER;
BEGIN
  SELECT "value" INTO s FROM "Setting" WHERE "key" = 'progress';
  IF s IS NULL OR NOT COALESCE((s->>'enabled')::BOOLEAN, false) THEN RETURN NULL; END IF;
  share := 100;
  seated := p_players;
  IF p_bots > 0 THEN
    -- Computer players fill the table; such games keep only a share of the rewards.
    share := COALESCE((s->>'botPercent')::INTEGER, 50);
    seated := p_players + p_bots;
  END IF;
  IF share <= 0 OR seated < COALESCE((s->>'minPlayers')::INTEGER, 2) THEN RETURN NULL; END IF;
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
    INSERT INTO "PlayRecord" ("id", "userId", "gameKey", "won", "players", "bots", "xp", "points", "rewarded", "createdAt")
      VALUES (gen_random_uuid()::TEXT, p_user, game_key, p_won, p_players, p_bots, 0, 0, false, utc);
    RETURN jsonb_build_object('capped', true, 'game', rel."name");
  END IF;
  gain_xp := COALESCE((s->>'playXp')::INTEGER, 0) + CASE WHEN p_won THEN COALESCE((s->>'winXp')::INTEGER, 0) ELSE 0 END;
  gain_points := COALESCE((s->>'playPoints')::INTEGER, 0) + CASE WHEN p_won THEN COALESCE((s->>'winPoints')::INTEGER, 0) ELSE 0 END;
  SELECT g."bonusPercent" INTO bonus FROM "User" u JOIN "Grade" g ON g."id" = u."gradeId"
    WHERE u."id" = p_user AND (u."gradeExpires" IS NULL OR u."gradeExpires" > utc);
  gain_xp := floor(gain_xp * share / 100.0);
  gain_points := floor(gain_points * share / 100.0);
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
  INSERT INTO "PlayRecord" ("id", "userId", "gameKey", "won", "players", "bots", "xp", "points", "rewarded", "createdAt")
    VALUES (gen_random_uuid()::TEXT, p_user, game_key, p_won, p_players, p_bots, gain_xp, gain_points, true, utc);
  RETURN jsonb_build_object(
    'game', rel."name", 'won', p_won, 'xp', gain_xp, 'points', gain_points,
    'totalXp', total_xp, 'gameXp', game_xp, 'beforeXp', total_xp - gain_xp, 'beforeGameXp', game_xp - gain_xp
  );
END;
$$;

REVOKE ALL ON FUNCTION record_play(TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) FROM PUBLIC;
