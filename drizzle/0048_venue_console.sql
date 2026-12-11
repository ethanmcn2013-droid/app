-- Venue console (ADR-009, option 1): a venue, its staff, staff invitations, the plans it gives, and its record.
-- Additive only. Nothing here references users, carries a trigger or cascades: account erasure is never blocked,
-- and every delete is an explicit statement. No column is for a code, a fingerprint, a project or the account that started a plan;
-- the CHECKs refuse a code or an address in its usual written form, a tripwire for whole-value leaks, not for re-encoded data.
CREATE TABLE organisations (
  id text PRIMARY KEY NOT NULL,
  kind text NOT NULL DEFAULT 'venue',
  sponsor_id text NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  environment text NOT NULL,
  standing text NOT NULL,
  allowance integer NOT NULL,
  eligibility_kind text NOT NULL,
  eligibility_starts_at integer NOT NULL,
  eligibility_ends_at integer NOT NULL,
  terms_revision integer NOT NULL,
  provision_hash text NOT NULL,
  joined_on text NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CONSTRAINT organisation_id_shape CHECK(id GLOB 'org_*' AND length(id)=28 AND substr(id,5) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_kind CHECK(length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 10000),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(typeof(eligibility_starts_at)='integer' AND typeof(eligibility_ends_at)='integer' AND eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at AND eligibility_ends_at <= 8000000000000000),
  CONSTRAINT organisation_terms_revision CHECK(typeof(terms_revision)='integer' AND terms_revision BETWEEN 1 AND 2147483647),
  CONSTRAINT organisation_provision_hash CHECK(length(provision_hash)=64 AND provision_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_joined_on CHECK(joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_times CHECK(created_at > 0 AND updated_at >= created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisations_sponsor_unique ON organisations(sponsor_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisations_slug_unique ON organisations(slug);
--> statement-breakpoint
CREATE TABLE organisation_members (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  user_id text NOT NULL,
  role text NOT NULL,
  created_at integer NOT NULL,
  CONSTRAINT organisation_member_id_shape CHECK(id GLOB 'om_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_member_user CHECK(length(user_id) BETWEEN 1 AND 128),
  CONSTRAINT organisation_member_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_member_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_members_user_unique ON organisation_members(user_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_members_organisation ON organisation_members(organisation_id,role);
--> statement-breakpoint
CREATE TABLE organisation_invitations (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  email text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL,
  invited_by_kind text NOT NULL,
  invited_by_user_id text,
  created_at integer NOT NULL,
  expires_at integer NOT NULL,
  last_sent_at integer,
  send_claimed_at integer,
  CONSTRAINT organisation_invitation_id_shape CHECK(id GLOB 'oi_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_inviter CHECK(invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')),
  CONSTRAINT organisation_invitation_times CHECK(created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at)),
  CONSTRAINT organisation_invitation_send_claim CHECK(send_claimed_at IS NULL OR send_claimed_at >= created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_token_unique ON organisation_invitations(token_hash);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_address_unique ON organisation_invitations(organisation_id,email);
--> statement-breakpoint
CREATE TABLE organisation_plans (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  issuance_id text NOT NULL,
  licence_code_id text NOT NULL,
  request_key text NOT NULL,
  request_ordinal integer NOT NULL,
  request_hash text NOT NULL,
  label text NOT NULL,
  wedding_date text,
  delivery text NOT NULL,
  recipient_email text,
  send_state text NOT NULL DEFAULT 'none',
  send_attempt_id text,
  send_claimed_at integer,
  last_sent_at integer,
  send_failed_at integer,
  created_at integer NOT NULL,
  withdrawn_at integer,
  start_observed_at integer,
  started_on text,
  CONSTRAINT organisation_plan_id_shape CHECK(id GLOB 'op_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_issuance_id CHECK(issuance_id GLOB 'vi-*' AND length(issuance_id)=35),
  CONSTRAINT organisation_plan_licence_code_id CHECK(licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_request_ordinal CHECK(request_ordinal BETWEEN 0 AND 24),
  CONSTRAINT organisation_plan_request_hash CHECK(length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80 AND upper(label) NOT GLOB '*VENUE-?????-?????*'),
  CONSTRAINT organisation_plan_wedding_date CHECK(wedding_date IS NULL OR wedding_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_delivery CHECK(delivery IN ('email','code')),
  CONSTRAINT organisation_plan_recipient CHECK(recipient_email IS NULL OR (delivery='email' AND length(recipient_email) BETWEEN 3 AND 254 AND recipient_email = lower(recipient_email) AND recipient_email LIKE '%_@_%')),
  CONSTRAINT organisation_plan_send_state CHECK(send_state IN ('none','sent','failed') AND (delivery='email' OR send_state='none')),
  CONSTRAINT organisation_plan_send_claim CHECK((send_attempt_id IS NULL) = (send_claimed_at IS NULL)),
  CONSTRAINT organisation_plan_started CHECK(started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_plan_one_end CHECK(withdrawn_at IS NULL OR start_observed_at IS NULL),
  CONSTRAINT organisation_plan_times CHECK(created_at > 0 AND (withdrawn_at IS NULL OR withdrawn_at >= created_at) AND (start_observed_at IS NULL OR start_observed_at >= created_at))
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_request_unique ON organisation_plans(organisation_id,request_key,request_ordinal);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_licence_code_unique ON organisation_plans(licence_code_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_issuance_unique ON organisation_plans(issuance_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_scope_unique ON organisation_plans(organisation_id,id);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_organisation ON organisation_plans(organisation_id,created_at);
--> statement-breakpoint
CREATE TABLE organisation_events (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  kind text NOT NULL,
  actor_kind text NOT NULL,
  actor_user_id text,
  subject_user_id text,
  plan_id text,
  payload text NOT NULL DEFAULT '{}',
  occurred_on text,
  created_at integer NOT NULL,
  CONSTRAINT organisation_event_plan_scope FOREIGN KEY (organisation_id, plan_id) REFERENCES organisation_plans(organisation_id, id),
  CONSTRAINT organisation_event_id_shape CHECK(id GLOB 'oe_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_actor CHECK(actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')),
  CONSTRAINT organisation_event_couple CHECK((actor_kind='couple') = (kind='plan_redeemed')),
  CONSTRAINT organisation_event_subject CHECK(subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')),
  CONSTRAINT organisation_event_plan CHECK(kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL),
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND json_type(payload)='object' AND length(payload) <= 69 AND payload NOT GLOB '*[^a-zA-Z0-9_{}":,]*'),
  CONSTRAINT organisation_event_day CHECK((occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
  CONSTRAINT organisation_event_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_organisation ON organisation_events(organisation_id,created_at,id);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_events_started_unique ON organisation_events(plan_id) WHERE kind='plan_redeemed';
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_events_withdrawn_unique ON organisation_events(plan_id) WHERE kind='plan_withdrawn';
