ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS username TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS teachers_username_lower_uidx
  ON teachers (lower(username));
