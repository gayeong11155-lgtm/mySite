CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_id TEXT NOT NULL,
  visitor_email TEXT NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('visitor', 'ceo')),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX messages_visitor_order ON messages (visitor_id, id DESC);
