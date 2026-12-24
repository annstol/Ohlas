ALTER TABLE account ADD COLUMN username TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX account_username ON account(username);
