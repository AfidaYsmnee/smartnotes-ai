-- SmartNotes AI – Supabase PostgreSQL Schema
-- Run this in the Supabase SQL Editor to set up tables, indexes, and Row Level Security (RLS).

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Mahasiswa',
  avatar_url text,
  university text,
  major text,
  preferred_note_style text not null default 'structured'
    check (preferred_note_style in ('quick', 'structured', 'detailed')),
  preferred_ai_provider text default 'auto',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- 2. Uploaded Presentations (Materials)
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_name text not null,
  file_size bigint not null,
  file_type text not null,
  storage_path text,
  slide_count integer not null default 0,
  status text not null default 'processing'
    check (status in ('uploading', 'processing', 'ready', 'error')),
  error_message text,
  slides jsonb not null default '[]'::jsonb,
  structure_summary jsonb default '{}'::jsonb,
  has_images boolean not null default false,
  image_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_materials_user_id on public.materials(user_id, created_at desc);

alter table public.materials enable row level security;

create policy "Users can view own materials"
  on public.materials for select using (auth.uid() = user_id);
create policy "Users can insert own materials"
  on public.materials for insert with check (auth.uid() = user_id);
create policy "Users can update own materials"
  on public.materials for update using (auth.uid() = user_id);
create policy "Users can delete own materials"
  on public.materials for delete using (auth.uid() = user_id);

-- 3. Smart Notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null,
  style text not null default 'structured'
    check (style in ('quick', 'structured', 'detailed')),
  content_markdown text not null,
  sections jsonb not null default '[]'::jsonb,
  source_slides integer[] not null default '{}',
  is_simulated boolean not null default false,
  ai_provider text,
  ai_model text,
  word_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_user_id on public.notes(user_id, created_at desc);
create index if not exists idx_notes_material_id on public.notes(material_id);

alter table public.notes enable row level security;

create policy "Users can view own notes"
  on public.notes for select using (auth.uid() = user_id);
create policy "Users can insert own notes"
  on public.notes for insert with check (auth.uid() = user_id);
create policy "Users can update own notes"
  on public.notes for update using (auth.uid() = user_id);
create policy "Users can delete own notes"
  on public.notes for delete using (auth.uid() = user_id);

-- 4. Material Enrichments
create table if not exists public.enrichments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  evaluation jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  is_simulated boolean not null default false,
  ai_provider text,
  ai_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_enrichments_user_id on public.enrichments(user_id, created_at desc);
create index if not exists idx_enrichments_material_id on public.enrichments(material_id);

alter table public.enrichments enable row level security;

create policy "Users can view own enrichments"
  on public.enrichments for select using (auth.uid() = user_id);
create policy "Users can insert own enrichments"
  on public.enrichments for insert with check (auth.uid() = user_id);
create policy "Users can update own enrichments"
  on public.enrichments for update using (auth.uid() = user_id);
create policy "Users can delete own enrichments"
  on public.enrichments for delete using (auth.uid() = user_id);

-- 5. Learning Mind Maps
create table if not exists public.mind_maps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null,
  source_mode text not null default 'original'
    check (source_mode in ('original', 'complete')),
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  tree_data jsonb not null default '{}'::jsonb,
  is_simulated boolean not null default false,
  ai_provider text,
  ai_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mind_maps_user_id on public.mind_maps(user_id, created_at desc);
create index if not exists idx_mind_maps_material_id on public.mind_maps(material_id);

alter table public.mind_maps enable row level security;

create policy "Users can view own mind maps"
  on public.mind_maps for select using (auth.uid() = user_id);
create policy "Users can insert own mind maps"
  on public.mind_maps for insert with check (auth.uid() = user_id);
create policy "Users can update own mind maps"
  on public.mind_maps for update using (auth.uid() = user_id);
create policy "Users can delete own mind maps"
  on public.mind_maps for delete using (auth.uid() = user_id);

-- 6. Study History (Audit trail of learning actions)
create table if not exists public.study_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  material_id uuid references public.materials(id) on delete set null,
  action_type text not null,
  title text not null,
  description text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_history_user_id on public.study_history(user_id, created_at desc);

alter table public.study_history enable row level security;

create policy "Users can view own study history"
  on public.study_history for select using (auth.uid() = user_id);
create policy "Users can insert own study history"
  on public.study_history for insert with check (auth.uid() = user_id);
create policy "Users can delete own study history"
  on public.study_history for delete using (auth.uid() = user_id);

-- 7. Storage bucket for uploaded PPT/PPTX files (run once)
insert into storage.buckets (id, name, public)
values ('presentations', 'presentations', false)
on conflict (id) do nothing;

create policy "Users can upload own presentation files"
  on storage.objects for insert
  with check (bucket_id = 'presentations' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can read own presentation files"
  on storage.objects for select
  using (bucket_id = 'presentations' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own presentation files"
  on storage.objects for delete
  using (bucket_id = 'presentations' and auth.uid()::text = (storage.foldername(name))[1]);
