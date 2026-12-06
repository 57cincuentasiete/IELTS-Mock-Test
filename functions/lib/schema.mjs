// D1 schema for questions, answer documents, and recording metadata.
// Audio bytes live in the RECORDINGS R2 bucket, not in this database.
// storage/schema.sql must stay identical to SCHEMA_SQL.

export const SCHEMA_SQL = `CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  set_id TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions (set_id, module, updated_at DESC);

CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY,
  set_id TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_answers_lookup ON answers (set_id, module, updated_at DESC);

CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  set_id TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  content_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recordings_lookup ON recordings (set_id, module, updated_at DESC);
`;
