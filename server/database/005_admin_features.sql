CREATE TABLE IF NOT EXISTS student_dashboard.admins (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  first_name varchar(60) NOT NULL CHECK (length(btrim(first_name)) > 0),
  last_name varchar(60) NOT NULL CHECK (length(btrim(last_name)) > 0),
  email varchar(254) NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_dashboard.admin_sessions (
  token_hash text PRIMARY KEY,
  admin_id integer NOT NULL REFERENCES student_dashboard.admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);