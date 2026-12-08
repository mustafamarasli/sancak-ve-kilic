# DATABASE_DESIGN (v1.0.0)

## Yerel (IndexedDB `sancak`, sürüm 1)
| Depo | Anahtar | İçerik |
|---|---|---|
| saves | `slot` ("oto", "1".."5") | `{slot, date, label, data}` (data = `serialize(state)`) |
| campaign | `"osmanli"` | `{completed: number[]}` |
| settings | `"main"` | `{music, sfx, voice, lastSetup}` |

## Sunucu (Cloudflare D1)
```sql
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
```
Oturumlar durumsuz imzalı belirteç olduğu için ayrı oturum tablosu yok (D-033).
