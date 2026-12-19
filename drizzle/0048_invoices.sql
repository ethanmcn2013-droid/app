-- Invoices and credit notes. Additive; nothing existing changes.
CREATE TABLE invoices (
  id text PRIMARY KEY NOT NULL,
  kind text NOT NULL,
  number text NOT NULL,
  test integer NOT NULL DEFAULT 0,
  token text NOT NULL,
  workspace_id text,
  user_id text,
  stripe_invoice_id text,
  stripe_credit_note_id text,
  credits_invoice_id text,
  reason text,
  issued_on text NOT NULL,
  period_start text NOT NULL,
  period_end text NOT NULL,
  due_on text,
  currency text NOT NULL DEFAULT 'EUR',
  vat_treatment text NOT NULL,
  vat_rate_percent integer NOT NULL,
  subtotal_cents integer NOT NULL,
  vat_cents integer NOT NULL,
  total_cents integer NOT NULL,
  status text NOT NULL,
  buyer_json text NOT NULL,
  lines_json text NOT NULL,
  seller_json text NOT NULL,
  words_json text NOT NULL,
  paid_on text,
  paid_by text,
  paid_how text,
  receipt_number text,
  transfer_told_on text,
  transfer_expected_on text,
  reminders_sent integer NOT NULL DEFAULT 0,
  personal_flagged_at integer,
  created_at integer NOT NULL,
  CONSTRAINT invoices_kind CHECK(kind IN ('invoice','credit_note')),
  CONSTRAINT invoices_status CHECK(status IN ('due','transfer_on_its_way','paid','refunded')),
  CONSTRAINT invoices_vat CHECK(vat_treatment IN ('standard','reverse_charge')),
  CONSTRAINT invoices_currency CHECK(currency = 'EUR'),
  CONSTRAINT invoices_sum CHECK(subtotal_cents + vat_cents = total_cents)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_invoices_number ON invoices (number, test);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_invoices_token ON invoices (token);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_invoices_stripe_invoice ON invoices (stripe_invoice_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_invoices_stripe_credit_note ON invoices (stripe_credit_note_id);
--> statement-breakpoint
CREATE INDEX idx_invoices_workspace ON invoices (workspace_id, issued_on);
--> statement-breakpoint
CREATE INDEX idx_invoices_due ON invoices (status, due_on);
--> statement-breakpoint
CREATE TABLE invoice_sequences (
  series text PRIMARY KEY NOT NULL,
  last_value integer NOT NULL DEFAULT 0
);
