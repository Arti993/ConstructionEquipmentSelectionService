CREATE TABLE IF NOT EXISTS app_workspaces (
 id text PRIMARY KEY,
 data jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_users (
 email text PRIMARY KEY,
 password_hash text NOT NULL,
 workspace_id text NOT NULL
);
