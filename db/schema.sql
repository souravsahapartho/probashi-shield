create table if not exists agencies (
  rl_no text primary key,
  rl_number integer not null,
  name text not null,
  name_search text not null,
  address text,
  phone text,
  licence_status text not null,
  valid_until date,
  source text not null,
  source_url text,
  imported_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agencies_rl_number_idx on agencies (rl_number);
create index if not exists agencies_name_search_idx on agencies (name_search);
create index if not exists agencies_status_idx on agencies (licence_status);

create table if not exists import_runs (
  id serial primary key,
  source text not null,
  source_url text,
  rows_read integer not null default 0,
  rows_upserted integer not null default 0,
  rows_skipped integer not null default 0,
  partial boolean not null default false,
  note text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists cost_references (
  country_key text primary key,
  country_bn text not null,
  country_en text not null,
  max_cost_bdt integer not null,
  source text not null,
  source_year integer,
  updated_at timestamptz not null default now()
);

create table if not exists reports (
  id serial primary key,
  agency_rl text references agencies (rl_no) on delete set null,
  agency_name text,
  amount_bdt integer,
  details text not null,
  status text not null default 'new' check (status in ('new', 'reviewing', 'confirmed', 'dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists reports_agency_idx on reports (agency_rl, status);
