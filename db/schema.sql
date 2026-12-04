-- Skema Neon Postgres untuk Catatan Belajar (sudah dijalankan di project royal-tooth-35677449)
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  subject text,
  embedding vector(1024),               -- @cf/baai/bge-m3
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notes_user_idx ON notes (user_id, updated_at DESC);
CREATE INDEX notes_embedding_idx ON notes USING hnsw (embedding vector_cosine_ops);

CREATE TABLE request_log (
  id bigserial PRIMARY KEY,
  ts timestamptz NOT NULL DEFAULT now(),
  service text NOT NULL,
  method text NOT NULL,
  route text NOT NULL,
  status int NOT NULL,
  duration_ms real NOT NULL
);
CREATE INDEX request_log_ts_idx ON request_log (ts);

-- Row Level Security: role pemilik tabel melewati RLS, jadi API berpindah ke app_user
-- (SET LOCAL ROLE app_user) dan mengisi app.user_id dari JWT di setiap transaksi.
CREATE ROLE app_user NOLOGIN;
GRANT app_user TO neondb_owner;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notes TO app_user;

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes FORCE ROW LEVEL SECURITY;
CREATE POLICY notes_select_own ON notes FOR SELECT TO app_user
  USING (user_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY notes_insert_own ON notes FOR INSERT TO app_user
  WITH CHECK (user_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY notes_update_own ON notes FOR UPDATE TO app_user
  USING (user_id = current_setting('app.user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY notes_delete_own ON notes FOR DELETE TO app_user
  USING (user_id = current_setting('app.user_id', true)::uuid);

-- Lampiran gambar untuk catatan (Markdown memakai ![alt](attachment:<id>)); sudah dijalankan.
CREATE TABLE attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mime text NOT NULL, size int NOT NULL, data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_user_idx ON attachments (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON attachments TO app_user;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY attachments_select_own ON attachments FOR SELECT TO app_user USING (user_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY attachments_insert_own ON attachments FOR INSERT TO app_user WITH CHECK (user_id = current_setting('app.user_id', true)::uuid);
CREATE POLICY attachments_delete_own ON attachments FOR DELETE TO app_user USING (user_id = current_setting('app.user_id', true)::uuid);
