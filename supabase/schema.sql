-- 오늘핏 데이터베이스 설정
-- Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run 한 번이면 끝!

-- 1) 회원 프로필
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null default '회원' check (char_length(nickname) between 1 and 20),
  gender text check (gender in ('M','F')),
  birth date,
  age int,
  height numeric,
  activity numeric default 1.375,
  level text default 'beginner',
  place text default 'home',
  pain text default '',
  created_at timestamptz default now()
);

-- 가입하면 프로필 자동 생성
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, coalesce(left(new.raw_user_meta_data->>'nickname', 20), '회원'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2) 인바디 기록
create table if not exists public.inbody_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  measured_at date not null default current_date,
  gender text, age int, height numeric,
  weight numeric not null, smm numeric, fat numeric, pbf numeric, visceral numeric, bmr numeric,
  seg jsonb,
  memo text,
  created_at timestamptz default now()
);
create index if not exists inbody_user_idx on public.inbody_records (user_id, measured_at);

-- (예전 버전으로 이미 만든 경우를 위한 열 추가)
alter table public.profiles add column if not exists place text default 'home';
alter table public.profiles add column if not exists pain text default '';
alter table public.inbody_records add column if not exists seg jsonb;

-- 3) 목표 (1인 1개)
create table if not exists public.goals (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);

-- 4) 하루 체크리스트
create table if not exists public.daily_checks (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  items jsonb not null default '{}',
  primary key (user_id, date)
);

-- 5) 게시판
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nickname text not null default '회원',
  category text not null default '자유' check (category in ('인증','식단','질문','자유')),
  title text not null check (char_length(title) between 1 and 100),
  content text not null check (char_length(content) between 1 and 3000),
  shared jsonb,
  created_at timestamptz default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nickname text not null default '회원',
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (post_id, user_id)
);

-- 글·댓글 닉네임은 서버가 프로필에서 채움 (닉네임 사칭 방지)
create or replace function public.set_nickname() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.nickname := coalesce((select nickname from public.profiles where id = auth.uid()), '회원');
  return new;
end $$;
drop trigger if exists posts_nick on public.posts;
create trigger posts_nick before insert on public.posts for each row execute procedure public.set_nickname();
drop trigger if exists comments_nick on public.comments;
create trigger comments_nick before insert on public.comments for each row execute procedure public.set_nickname();

-- 6) 보안 규칙 (RLS): 개인 기록은 본인만, 게시판은 누구나 읽고 본인 글만 수정·삭제
alter table public.profiles enable row level security;
alter table public.inbody_records enable row level security;
alter table public.goals enable row level security;
alter table public.daily_checks enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "own records" on public.inbody_records;
create policy "own records" on public.inbody_records for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own goal" on public.goals;
create policy "own goal" on public.goals for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own checks" on public.daily_checks;
create policy "own checks" on public.daily_checks for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "read posts" on public.posts;
create policy "read posts" on public.posts for select to anon, authenticated using (true);
drop policy if exists "write own post" on public.posts;
create policy "write own post" on public.posts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "edit own post" on public.posts;
create policy "edit own post" on public.posts for update to authenticated using (auth.uid() = user_id);
drop policy if exists "delete own post" on public.posts;
create policy "delete own post" on public.posts for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "read comments" on public.comments;
create policy "read comments" on public.comments for select to anon, authenticated using (true);
drop policy if exists "write own comment" on public.comments;
create policy "write own comment" on public.comments for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "delete own comment" on public.comments;
create policy "delete own comment" on public.comments for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "read likes" on public.likes;
create policy "read likes" on public.likes for select to anon, authenticated using (true);
drop policy if exists "like" on public.likes;
create policy "like" on public.likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "unlike" on public.likes;
create policy "unlike" on public.likes for delete to authenticated using (auth.uid() = user_id);

-- 7) 접근 권한
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.comments, public.likes to anon;
grant select, insert, update, delete on public.profiles, public.inbody_records, public.goals, public.daily_checks, public.posts, public.comments, public.likes to authenticated;
