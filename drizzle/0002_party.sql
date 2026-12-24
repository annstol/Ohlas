CREATE TABLE party (code TEXT PRIMARY KEY, film TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE party_event (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL REFERENCES party(code) ON DELETE CASCADE, who TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, kind TEXT, pos REAL, playing INTEGER, at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX party_event_code ON party_event(code, id);
