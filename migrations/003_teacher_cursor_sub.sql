ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS cursor_sub TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS teachers_cursor_sub_uidx
  ON teachers (cursor_sub)
  WHERE cursor_sub IS NOT NULL;
