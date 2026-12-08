-- Step 6: Telegram publishing pipeline ("Tele Master" bot, @my_prothombot, ID 8497809487 -> "Make Idea" channel -> Supabase)
-- Public read-only via RLS; inserts/updates happen exclusively through the server webhook route
-- (/api/telegram/webhook) using the Supabase service_role key.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  telegram_message_id bigint not null unique,
  channel text not null,
  text text,
  media_type text not null default 'none',
  media_file_info jsonb,
  created_at timestamptz not null default now()
);

-- Fast newest-first feed queries for /posts
create index if not exists posts_created_at_desc_idx
  on public.posts (created_at desc);

-- Fast lookup when /api/telegram/media verifies a requested file_id belongs to a stored post
create index if not exists posts_media_file_id_idx
  on public.posts ((media_file_info ->> 'file_id'))
  where media_file_info is not null;

create index if not exists posts_media_thumb_file_id_idx
  on public.posts ((media_file_info ->> 'thumbnail_file_id'))
  where media_file_info is not null;

-- Row Level Security: public read-only, no browser writes
alter table public.posts enable row level security;

drop policy if exists "Public read access for posts" on public.posts;
create policy "Public read access for posts"
  on public.posts
  for select
  to anon, authenticated
  using (true);

-- Intentionally NO insert, update, or delete policies for anon/authenticated.
-- Only the server webhook route (/api/telegram/webhook) using SUPABASE_SERVICE_ROLE_KEY
-- may insert or update rows in public.posts.
