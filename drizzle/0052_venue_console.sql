-- Venue console: a venue, its staff, their invitations, the plans it gives, its rooms and layouts, its seal and its record.
-- Additive only. Nothing here references users or workspaces, carries a trigger or cascades, so account erasure is never
-- blocked and every delete is an explicit statement. No column holds a gift code. The one link from a plan to the project
-- that started it is organisation_plan_links, which no console query reads back to a venue.
CREATE TABLE organisations (
  id text PRIMARY KEY NOT NULL,
  sponsor_id text NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  environment text NOT NULL,
  standing text NOT NULL DEFAULT 'active',
  allowance integer NOT NULL,
  eligibility_kind text NOT NULL,
  eligibility_starts_at integer NOT NULL,
  eligibility_ends_at integer NOT NULL,
  joined_on text NOT NULL,
  seal_draft text,
  seal_live text,
  seal_version integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CONSTRAINT organisation_id_shape CHECK(id GLOB 'org_*' AND length(id)=28 AND substr(id,5) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_sponsor_id CHECK(length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'),
  CONSTRAINT organisation_name CHECK(length(name) BETWEEN 1 AND 160),
  CONSTRAINT organisation_environment CHECK(environment IN ('internal_test','production')),
  CONSTRAINT organisation_standing CHECK(standing IN ('pilot','active','payment_due','cancelled')),
  CONSTRAINT organisation_allowance CHECK(allowance BETWEEN 0 AND 10000),
  CONSTRAINT organisation_eligibility_kind CHECK(eligibility_kind IN ('standard','founding','pilot')),
  CONSTRAINT organisation_eligibility_window CHECK(eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at AND eligibility_ends_at <= 8000000000000000),
  CONSTRAINT organisation_joined_on CHECK(joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_seals CHECK((seal_draft IS NULL OR (json_valid(seal_draft) AND length(seal_draft) <= 200000)) AND (seal_live IS NULL OR (json_valid(seal_live) AND length(seal_live) <= 200000))),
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
  paused_at integer,
  last_seen_on text,
  created_at integer NOT NULL,
  CONSTRAINT organisation_member_id_shape CHECK(id GLOB 'om_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_member_user CHECK(length(user_id) BETWEEN 1 AND 128),
  CONSTRAINT organisation_member_role CHECK(role IN ('owner','manager','coordinator','viewer')),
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
  invited_by text,
  created_at integer NOT NULL,
  expires_at integer NOT NULL,
  CONSTRAINT organisation_invitation_id_shape CHECK(id GLOB 'oi_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_email CHECK(length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'),
  CONSTRAINT organisation_invitation_role CHECK(role IN ('owner','manager','coordinator','viewer')),
  CONSTRAINT organisation_invitation_token_hash CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_invitation_times CHECK(created_at > 0 AND expires_at > created_at)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_token_unique ON organisation_invitations(token_hash);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_invitations_address_unique ON organisation_invitations(organisation_id,email);
--> statement-breakpoint
CREATE TABLE organisation_plans (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  request_key text NOT NULL,
  issuance_id text NOT NULL,
  licence_code_id text NOT NULL,
  name_a text NOT NULL,
  name_b text NOT NULL,
  wedding_date text,
  email text,
  phone text,
  notes text,
  carer_member_id text,
  coming integer,
  coming_asked_on text,
  sent_count integer,
  sent_on text,
  sent_was integer,
  layout_id text,
  layout_version integer,
  layout_on text,
  offer_layout_id text,
  offer_version integer,
  offer_on text,
  created_at integer NOT NULL,
  withdrawn_at integer,
  started_on text,
  CONSTRAINT organisation_plan_id_shape CHECK(id GLOB 'op_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_plan_request_key CHECK(length(request_key) BETWEEN 8 AND 64 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_plan_issuance_id CHECK(issuance_id GLOB 'vi-*' AND length(issuance_id)=35),
  CONSTRAINT organisation_plan_licence_code_id CHECK(licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36),
  CONSTRAINT organisation_plan_names CHECK(length(name_a) BETWEEN 1 AND 60 AND length(name_b) BETWEEN 0 AND 60 AND upper(name_a||' '||name_b) NOT GLOB '*VENUE-?????-?????*'),
  CONSTRAINT organisation_plan_wedding_date CHECK(wedding_date IS NULL OR wedding_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_plan_contact CHECK((email IS NULL OR length(email) BETWEEN 3 AND 254) AND (phone IS NULL OR length(phone) BETWEEN 1 AND 40) AND (notes IS NULL OR length(notes) BETWEEN 1 AND 4000)),
  CONSTRAINT organisation_plan_counts CHECK((coming IS NULL OR coming BETWEEN 1 AND 2000) AND (sent_count IS NULL OR sent_count BETWEEN 1 AND 2000) AND (sent_was IS NULL OR sent_was BETWEEN 1 AND 2000) AND ((sent_count IS NULL) = (sent_on IS NULL))),
  CONSTRAINT organisation_plan_layout CHECK((layout_id IS NULL) = (layout_version IS NULL) AND (layout_id IS NULL) = (layout_on IS NULL)),
  CONSTRAINT organisation_plan_offer CHECK((offer_layout_id IS NULL) = (offer_version IS NULL) AND (offer_layout_id IS NULL) = (offer_on IS NULL)),
  CONSTRAINT organisation_plan_one_end CHECK(withdrawn_at IS NULL OR started_on IS NULL),
  CONSTRAINT organisation_plan_times CHECK(created_at > 0 AND (withdrawn_at IS NULL OR withdrawn_at >= created_at))
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_request_unique ON organisation_plans(organisation_id,request_key);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_licence_code_unique ON organisation_plans(licence_code_id);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plans_issuance_unique ON organisation_plans(issuance_id);
--> statement-breakpoint
CREATE INDEX idx_organisation_plans_organisation ON organisation_plans(organisation_id,created_at);
--> statement-breakpoint
CREATE TABLE organisation_plan_links (
  plan_id text PRIMARY KEY NOT NULL REFERENCES organisation_plans(id),
  workspace_id text NOT NULL,
  created_at integer NOT NULL,
  CONSTRAINT organisation_plan_link_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX organisation_plan_links_workspace_unique ON organisation_plan_links(workspace_id);
--> statement-breakpoint
CREATE TABLE organisation_rooms (
  organisation_id text NOT NULL REFERENCES organisations(id),
  id text NOT NULL,
  data text NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  PRIMARY KEY(organisation_id,id),
  CONSTRAINT organisation_room_id CHECK(length(id) BETWEEN 3 AND 48 AND id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_room_data CHECK(json_valid(data) AND length(data) <= 20000)
);
--> statement-breakpoint
CREATE TABLE organisation_layouts (
  organisation_id text NOT NULL REFERENCES organisations(id),
  id text NOT NULL,
  room_id text NOT NULL,
  name text NOT NULL,
  note text NOT NULL DEFAULT '',
  can_move integer NOT NULL DEFAULT 1,
  plan text NOT NULL,
  guests integer,
  hand integer NOT NULL DEFAULT 0,
  offered integer NOT NULL DEFAULT 0,
  only_plan_id text,
  asked_by_member_id text,
  asked_on text,
  published_version integer,
  revision integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  PRIMARY KEY(organisation_id,id),
  CONSTRAINT organisation_layout_id CHECK(length(id) BETWEEN 3 AND 48 AND id NOT GLOB '*[^A-Za-z0-9_-]*'),
  CONSTRAINT organisation_layout_words CHECK(length(name) BETWEEN 1 AND 160 AND length(note) <= 400),
  CONSTRAINT organisation_layout_plan CHECK(json_valid(plan) AND length(plan) <= 100000),
  CONSTRAINT organisation_layout_guests CHECK(guests IS NULL OR guests BETWEEN 0 AND 2000),
  CONSTRAINT organisation_layout_offered CHECK(offered = 0 OR (published_version IS NOT NULL AND only_plan_id IS NULL))
);
--> statement-breakpoint
CREATE TABLE organisation_layout_versions (
  organisation_id text NOT NULL REFERENCES organisations(id),
  layout_id text NOT NULL,
  version integer NOT NULL,
  published_on text NOT NULL,
  snapshot text NOT NULL,
  PRIMARY KEY(organisation_id,layout_id,version),
  CONSTRAINT organisation_layout_version_number CHECK(version BETWEEN 1 AND 100000),
  CONSTRAINT organisation_layout_version_snapshot CHECK(json_valid(snapshot) AND length(snapshot) <= 130000)
);
--> statement-breakpoint
CREATE TABLE organisation_events (
  id text PRIMARY KEY NOT NULL,
  organisation_id text NOT NULL REFERENCES organisations(id),
  kind text NOT NULL,
  actor_member_id text,
  plan_id text,
  detail text NOT NULL DEFAULT '{}',
  created_at integer NOT NULL,
  CONSTRAINT organisation_event_id_shape CHECK(id GLOB 'oe_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT organisation_event_kind CHECK(length(kind) BETWEEN 3 AND 40 AND kind NOT GLOB '*[^a-z_]*'),
  CONSTRAINT organisation_event_detail CHECK(json_valid(detail) AND json_type(detail)='object' AND length(detail) <= 400),
  CONSTRAINT organisation_event_time CHECK(created_at > 0)
);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_organisation ON organisation_events(organisation_id,created_at,id);
--> statement-breakpoint
CREATE INDEX idx_organisation_events_plan ON organisation_events(plan_id);
--> statement-breakpoint
CREATE TABLE organisation_use_days (
  organisation_id text NOT NULL REFERENCES organisations(id),
  plan_id text NOT NULL,
  day text NOT NULL,
  tool text NOT NULL,
  PRIMARY KEY(organisation_id,day,tool,plan_id),
  CONSTRAINT organisation_use_day CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CONSTRAINT organisation_use_tool CHECK(tool IN ('guests','tasks','timeline','seating','money'))
);
--> statement-breakpoint
CREATE INDEX idx_organisation_use_days_plan ON organisation_use_days(plan_id);
