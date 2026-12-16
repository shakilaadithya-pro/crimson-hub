-- CrimsonHub / StreamHub Supabase PostgreSQL Schema

-- 1. Profiles (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  avatar_url text,
  role text default 'user' check (role in ('user', 'moderator', 'admin')),
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone"
  on public.profiles for select using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- Auto-create profile when a new user signs up (Email or Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'user_' || substr(new.id::text, 1, 6)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Videos (metadata & R2/Bunny URLs)
create table if not exists public.videos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  description text default '',
  category text not null,
  tags text[] default '{}',
  playback_url text not null,
  thumbnail_url text,
  duration_seconds int default 0,
  views bigint default 0,
  likes_count bigint default 0,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

alter table public.videos enable row level security;

drop policy if exists "Approved videos are public" on public.videos;
create policy "Approved videos are public"
  on public.videos for select
  using (status = 'approved' or auth.uid() = user_id);

drop policy if exists "Authenticated users can insert videos" on public.videos;
create policy "Authenticated users can insert videos"
  on public.videos for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own videos" on public.videos;
create policy "Users can update own videos"
  on public.videos for update
  using (auth.uid() = user_id);

-- 3. Comments
create table if not exists public.comments (
  id uuid default gen_random_uuid() primary key,
  video_id uuid references public.videos(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  body text not null,
  created_at timestamptz default now()
);

alter table public.comments enable row level security;

drop policy if exists "Comments are viewable by everyone" on public.comments;
create policy "Comments are viewable by everyone"
  on public.comments for select using (true);

drop policy if exists "Authenticated users can post comments" on public.comments;
create policy "Authenticated users can post comments"
  on public.comments for insert
  with check (auth.uid() = user_id);

-- 4. Video Likes
create table if not exists public.video_likes (
  video_id uuid references public.videos(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  primary key (video_id, user_id)
);

alter table public.video_likes enable row level security;

drop policy if exists "Likes are viewable by everyone" on public.video_likes;
create policy "Likes are viewable by everyone"
  on public.video_likes for select using (true);

drop policy if exists "Authenticated users can toggle likes" on public.video_likes;
create policy "Authenticated users can toggle likes"
  on public.video_likes for all
  using (auth.uid() = user_id);
