ALTER TABLE film_stats ADD COLUMN fear INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE film_stats ADD COLUMN cry INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE track (code TEXT PRIMARY KEY, film TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE track_marks (code TEXT NOT NULL REFERENCES track(code) ON DELETE CASCADE, who TEXT NOT NULL, name TEXT NOT NULL, marks TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(code, who));
