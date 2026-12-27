-- Stockage FACTICE minimal (jamais sur la vraie base) : mêmes tables, mêmes rôles et mêmes droits de base que Supabase Storage,
-- pour essayer les règles d’accès (RLS) d’un espace privé. Ne signe rien : la signature est faite par le vrai service.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if; end $$;
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner_id text, created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security; alter table storage.buckets enable row level security;
grant usage on schema storage to anon, authenticated, service_role; grant usage on schema public to service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
