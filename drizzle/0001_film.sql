CREATE TABLE film_review (
 id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
 film TEXT NOT NULL, nickname TEXT NOT NULL, rating INTEGER NOT NULL, body TEXT NOT NULL,
 scenes TEXT NOT NULL, spoiler INTEGER NOT NULL, published INTEGER NOT NULL, updated INTEGER NOT NULL,
 UNIQUE(author,film,published)
);
--> statement-breakpoint
CREATE INDEX reviews_visible ON film_review(published,film);
--> statement-breakpoint
CREATE TABLE shelf (owner TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,film TEXT NOT NULL, saved INTEGER NOT NULL DEFAULT 0, progress TEXT, PRIMARY KEY(owner,film));
--> statement-breakpoint
CREATE TABLE film_stats (film TEXT NOT NULL, variant TEXT NOT NULL, slot INTEGER NOT NULL, nonce TEXT NOT NULL, revision INTEGER NOT NULL, seen INTEGER NOT NULL, away INTEGER NOT NULL, positive INTEGER NOT NULL, negative INTEGER NOT NULL, smile INTEGER NOT NULL, brows INTEGER NOT NULL, PRIMARY KEY(film, variant, slot, nonce));
--> statement-breakpoint
CREATE TABLE extra_films(id TEXT PRIMARY KEY,title TEXT NOT NULL,year INTEGER NOT NULL,duration INTEGER NOT NULL, UNIQUE(title,year));
