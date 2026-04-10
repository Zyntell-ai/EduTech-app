-- ─────────────────────────────────────────────────────────────
-- BrightPath Academy — Supabase Schema
-- Run this in your Supabase SQL editor
-- ─────────────────────────────────────────────────────────────

-- SESSIONS table (demo / trial class bookings)
create table if not exists sessions (
  id                uuid primary key default gen_random_uuid(),
  student_name      text not null,
  parent_phone      text not null,
  course_type       text not null,   -- JEE Main & Advanced | NEET UG Preparation | Foundation (Class 6–10) | Board Exam Prep (Class 11–12) | Language Courses | Coding & Digital Skills
  current_class     text,            -- e.g. "Class 10", "Class 12", "Dropper"
  batch_preference  text,            -- Morning | Afternoon | Evening | Weekend | Online / Hybrid
  counselor         text not null,
  date              date not null,
  time_slot         text not null,
  status            text not null default 'scheduled',  -- scheduled | attended | enrolled | no_show | cancelled
  notes             text,
  whatsapp_sent     boolean default false,
  gcal_event_id     text,
  created_at        timestamptz default now()
);

-- INDEXES for fast queries
create index if not exists idx_sessions_date        on sessions(date);
create index if not exists idx_sessions_counselor   on sessions(counselor);
create index if not exists idx_sessions_status      on sessions(status);
create index if not exists idx_sessions_course_type on sessions(course_type);

-- COUNSELOR CONFIG table (max demo slots per counselor per day)
create table if not exists counselor_config (
  id          serial primary key,
  counselor   text unique not null,
  max_slots   int not null default 10
);

-- Seed default counselors (TIME_SLOTS has 10 entries)
insert into counselor_config (counselor, max_slots) values
  ('Dr. Ramesh Iyer',    10),
  ('Dr. Kavitha Menon',  10),
  ('Siddharth Bhat',     10),
  ('Priya Agarwal',      10),
  ('Arjun Nair',         10)
on conflict (counselor) do nothing;

-- RLS (Row Level Security) — allow all for now (lock down in production)
alter table sessions          enable row level security;
alter table counselor_config  enable row level security;

create policy "Allow all" on sessions         for all using (true) with check (true);
create policy "Allow all" on counselor_config for all using (true) with check (true);