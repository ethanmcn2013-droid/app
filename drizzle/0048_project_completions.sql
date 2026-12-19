-- Project Finale: an explicit, durable record of each time a project is completed.
-- Additive only. A completed project stays readable; reopening keeps every record.
ALTER TABLE workspaces ADD COLUMN completed_at integer;
--> statement-breakpoint
CREATE TABLE project_completions (
  id text PRIMARY KEY NOT NULL,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  sequence integer NOT NULL,
  completed_at integer NOT NULL,
  completed_by text NOT NULL,
  metrics text NOT NULL,
  idempotency_key text NOT NULL,
  reopened_at integer,
  reopened_by text,
  CONSTRAINT project_completions_sequence CHECK(sequence >= 1),
  CONSTRAINT project_completions_reopen CHECK((reopened_at IS NULL AND reopened_by IS NULL) OR (reopened_at IS NOT NULL AND reopened_by IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_project_completions_sequence ON project_completions (workspace_id, sequence);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_project_completions_idempotency ON project_completions (idempotency_key);
