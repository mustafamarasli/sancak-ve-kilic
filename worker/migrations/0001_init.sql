-- Sancak ve Kılıç sunucu şeması (DATABASE_DESIGN.md)
CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL COLLATE NOCASE,
  pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE friendships (user_id INTEGER NOT NULL, friend_id INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','accepted')), created_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, friend_id));
CREATE TABLE matches (id INTEGER PRIMARY KEY, room_code TEXT NOT NULL, mode TEXT NOT NULL,
  map_type TEXT, map_size TEXT, seed INTEGER, started_at INTEGER, ended_at INTEGER, winner_team INTEGER);
CREATE TABLE match_players (match_id INTEGER NOT NULL, user_id INTEGER, slot INTEGER NOT NULL,
  team INTEGER NOT NULL, civ TEXT NOT NULL, is_ai INTEGER NOT NULL DEFAULT 0, result TEXT,
  PRIMARY KEY(match_id, slot));
CREATE INDEX match_players_user ON match_players(user_id);
CREATE INDEX friendships_friend ON friendships(friend_id);
-- Hız sınırı: anahtar başına sabit pencere sayacı.
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL);
