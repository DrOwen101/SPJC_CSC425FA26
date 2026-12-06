ALTER TABLE student_dashboard.users
  ADD COLUMN IF NOT EXISTS password_hash text;

CREATE TABLE IF NOT EXISTS student_dashboard.user_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id integer NOT NULL REFERENCES student_dashboard.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_sessions_expires_at_idx
  ON student_dashboard.user_sessions(expires_at);