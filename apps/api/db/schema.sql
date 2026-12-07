-- Crescent Loop: Supabase / Postgres schema (run in the Supabase SQL editor).
-- Bare-bones version for the first demo: one reports table. Profiles, crescent_events and
-- moderation_actions from the project plan are added in later iterations.

create extension if not exists postgis;

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  evening_date date not null,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  location geography(point, 4326) generated always as (st_setsrid(st_makepoint(lon, lat), 4326)::geography) stored,
  gps_accuracy_m double precision,
  outcome text not null check (outcome in ('seen', 'not_seen', 'clouded_out')),
  optical_aid text not null check (optical_aid in ('eye', 'binoculars', 'telescope', 'camera')),
  observed_at timestamptz not null,
  sky_clarity text check (sky_clarity in ('clear', 'hazy', 'partly_cloudy', 'cloudy')),
  notes text,
  -- Server-side check: q, V, zones, moon age, lag, plausibility label and reasons
  check_result jsonb not null
);

create index if not exists reports_evening_idx on reports (evening_date);
create index if not exists reports_location_idx on reports using gist (location);

-- Only the API (service role key) writes; nobody reads the raw table directly.
alter table reports enable row level security;

-- Optional photo sent with a report (downscaled JPEG data URL). Move to Supabase Storage later.
alter table reports add column if not exists photo text;
