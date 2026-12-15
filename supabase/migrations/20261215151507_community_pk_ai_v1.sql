-- NEW EARTH Community + PK + Official AI v1
-- Additive only. Existing world, heritage, base, workshop and vocabulary systems are untouched.

create schema if not exists private;

alter table public.player_progress
  add column if not exists community_influence_points bigint not null default 0
  check (community_influence_points >= 0);

create table if not exists public.ai_players (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_name text not null,
  tagline text not null default '',
  description text not null default '',
  vocabulary_level integer not null default 10000 check (vocabulary_level between 0 and 10000),
  is_official boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.ai_players enable row level security;
drop policy if exists "Active AI players are publicly readable" on public.ai_players;
create policy "Active AI players are publicly readable" on public.ai_players
  for select to anon, authenticated using (is_active = true);
grant select on public.ai_players to anon, authenticated;

insert into public.ai_players(code,display_name,tagline,description,vocabulary_level,is_official,is_active)
values ('NEW_EARTH_AI','NEW EARTH AI','官方 AI 竞技玩家 · 10,000 词级别',
'由 NEW EARTH 官方运营的公开标识 AI 对手。词汇等级是游戏内设定，不代表真人测评结果。第一版使用固定题库与可复现的服务端答题策略。',10000,true,true)
on conflict (code) do update set
  display_name=excluded.display_name,tagline=excluded.tagline,description=excluded.description,
  vocabulary_level=excluded.vocabulary_level,is_official=true,is_active=true;



create table if not exists public.world_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  event_type text not null check(event_type in ('vocabulary_milestone','influence_milestone','heritage_approved','building_approved','pk_result')),
  title text not null,
  body text not null,
  related_user_id uuid references auth.users(id) on delete set null,
  related_explorer_id text,
  threshold_value integer,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists world_events_active_idx on public.world_events(ends_at desc,created_at desc);
alter table public.world_events enable row level security;
drop policy if exists "World events are readable by authenticated explorers" on public.world_events;
create policy "World events are readable by authenticated explorers" on public.world_events
  for select to authenticated using (true);
grant select on public.world_events to authenticated;

create table if not exists private.player_event_milestones (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  vocabulary_milestone integer not null default 0,
  influence_milestone integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table private.player_event_milestones enable row level security;
revoke all on private.player_event_milestones from anon,authenticated;

create table if not exists public.community_member_directory (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  explorer_id text not null unique,
  nickname text not null,
  faction_code text,
  avatar_path text,
  created_at timestamptz not null default now()
);
alter table public.community_member_directory enable row level security;
drop policy if exists "Community member directory is readable" on public.community_member_directory;
create policy "Community member directory is readable" on public.community_member_directory
  for select to authenticated using (true);
grant select on public.community_member_directory to authenticated;

create or replace function private.sync_community_member_directory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op='DELETE' or new.nickname is null or new.faction_code is null then
    delete from public.community_member_directory where auth_user_id=old.auth_user_id;
    return case when tg_op='DELETE' then old else new end;
  end if;
  insert into public.community_member_directory(auth_user_id,explorer_id,nickname,faction_code,avatar_path,created_at)
  values(new.auth_user_id,new.explorer_id,new.nickname,new.faction_code,new.avatar_path,new.created_at)
  on conflict(auth_user_id) do update set
    explorer_id=excluded.explorer_id,nickname=excluded.nickname,
    faction_code=excluded.faction_code,avatar_path=excluded.avatar_path;
  return new;
end;
$$;
drop trigger if exists sync_community_member_directory_trigger on public.explorer_profiles;
create trigger sync_community_member_directory_trigger
after insert or update or delete on public.explorer_profiles
for each row execute function private.sync_community_member_directory();
insert into public.community_member_directory(auth_user_id,explorer_id,nickname,faction_code,avatar_path,created_at)
select auth_user_id,explorer_id,nickname,faction_code,avatar_path,created_at
from public.explorer_profiles where nickname is not null and faction_code is not null
on conflict(auth_user_id) do update set explorer_id=excluded.explorer_id,nickname=excluded.nickname,
  faction_code=excluded.faction_code,avatar_path=excluded.avatar_path;

create table if not exists public.community_user_blocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,blocked_user_id),
  check(user_id<>blocked_user_id)
);
alter table public.community_user_blocks enable row level security;
drop policy if exists "Players manage their own blocks" on public.community_user_blocks;
create policy "Players manage their own blocks" on public.community_user_blocks
  for all to authenticated using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));
grant select,insert,delete on public.community_user_blocks to authenticated;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_type text not null default 'player' check (author_type in ('player','ai')),
  author_user_id uuid references auth.users(id) on delete cascade,
  author_explorer_id text,
  ai_player_id uuid references public.ai_players(id),
  post_type text not null default 'post' check (post_type in ('post','building','pk_invite','system')),
  content text not null default '' check (char_length(content) <= 2000),
  image_urls text[] not null default '{}',
  building_id uuid references public.player_buildings(id) on delete set null,
  pk_match_id uuid,
  world_event_id uuid references public.world_events(id) on delete set null,
  status text not null default 'published' check (status in ('published','hidden','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_post_author_shape check (
    (author_type='player' and author_user_id is not null and author_explorer_id is not null and ai_player_id is null)
    or
    (author_type='ai' and author_user_id is null and author_explorer_id is null and ai_player_id is not null)
  ),
  constraint community_post_image_limit check (cardinality(image_urls)<=4),
  constraint community_post_payload check (
    char_length(trim(content)) > 0 or cardinality(image_urls) > 0 or building_id is not null or pk_match_id is not null
  )
);
alter table public.community_posts add column if not exists world_event_id uuid references public.world_events(id) on delete set null;
create index if not exists community_posts_feed_idx on public.community_posts(status,created_at desc);
create index if not exists community_posts_author_idx on public.community_posts(author_user_id,created_at desc);
alter table public.community_posts enable row level security;
drop policy if exists "Published community posts are readable" on public.community_posts;
create policy "Published community posts are readable" on public.community_posts
  for select to authenticated using (
    author_user_id=(select auth.uid()) or (
      status='published' and (author_user_id is null or not exists(
        select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=author_user_id)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=author_user_id)
      ))
    )
  );
drop policy if exists "Players can create their own community posts" on public.community_posts;
create policy "Players can create their own community posts" on public.community_posts
  for insert to authenticated with check (
    author_type='player'
    and author_user_id=(select auth.uid())
    and exists (
      select 1 from public.explorer_profiles p
      where p.auth_user_id=(select auth.uid())
        and p.explorer_id=author_explorer_id
        and p.nickname is not null
    )
    and post_type in ('post','building','pk_invite')
    and (building_id is null or exists(
      select 1 from public.player_buildings b
      where b.id=building_id and b.owner_id=(select auth.uid()) and b.review_status='approved'
    ))
  );
drop policy if exists "Players can edit their own community posts" on public.community_posts;
create policy "Players can edit their own community posts" on public.community_posts
  for update to authenticated using (author_user_id=(select auth.uid()))
  with check (
    author_user_id=(select auth.uid()) and author_type='player'
    and post_type in ('post','building','pk_invite')
    and exists(select 1 from public.explorer_profiles p
      where p.auth_user_id=(select auth.uid()) and p.explorer_id=author_explorer_id)
    and (building_id is null or exists(select 1 from public.player_buildings b
      where b.id=building_id and b.owner_id=(select auth.uid()) and b.review_status='approved'))
  );
drop policy if exists "Players can remove their own community posts" on public.community_posts;
create policy "Players can remove their own community posts" on public.community_posts
  for delete to authenticated using (author_user_id=(select auth.uid()));
grant select,insert,update,delete on public.community_posts to authenticated;

create table if not exists public.community_post_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  explorer_id text not null,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create index if not exists community_post_likes_user_idx on public.community_post_likes(user_id,created_at desc);
alter table public.community_post_likes enable row level security;
drop policy if exists "Community likes are readable" on public.community_post_likes;
create policy "Community likes are readable" on public.community_post_likes
  for select to authenticated using (true);
drop policy if exists "Players can like as themselves" on public.community_post_likes;
create policy "Players can like as themselves" on public.community_post_likes
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists (
      select 1 from public.explorer_profiles p
      where p.auth_user_id=(select auth.uid()) and p.explorer_id=explorer_id
    )
    and exists(select 1 from public.community_posts p where p.id=post_id and p.status='published'
      and (p.author_user_id is null or not exists(select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=p.author_user_id)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=p.author_user_id))))
  );
drop policy if exists "Players can unlike as themselves" on public.community_post_likes;
create policy "Players can unlike as themselves" on public.community_post_likes
  for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.community_post_likes to authenticated;

create or replace function private.apply_community_like_influence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_author uuid;
begin
  if tg_op='INSERT' then
    select author_user_id into v_author from public.community_posts where id=new.post_id and author_type='player';
    if v_author is not null and v_author<>new.user_id then
      update public.player_progress
      set community_influence_points=community_influence_points+5,updated_at=now()
      where auth_user_id=v_author;
    end if;
    return new;
  elsif tg_op='DELETE' then
    select author_user_id into v_author from public.community_posts where id=old.post_id and author_type='player';
    if v_author is not null and v_author<>old.user_id then
      update public.player_progress
      set community_influence_points=greatest(0,community_influence_points-5),updated_at=now()
      where auth_user_id=v_author;
    end if;
    return old;
  end if;
  return null;
end;
$$;
drop trigger if exists community_like_influence_trigger on public.community_post_likes;
create trigger community_like_influence_trigger
after insert or delete on public.community_post_likes
for each row execute function private.apply_community_like_influence();


create or replace function private.revoke_post_influence_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_likes integer;
begin
  if old.author_type='player' and old.author_user_id is not null then
    select count(*) into v_likes from public.community_post_likes
      where post_id=old.id and user_id<>old.author_user_id;
    if v_likes>0 then
      update public.player_progress
      set community_influence_points=greatest(0,community_influence_points-(v_likes*5)),updated_at=now()
      where auth_user_id=old.author_user_id;
    end if;
  end if;
  return old;
end;
$$;
drop trigger if exists community_post_revoke_influence_trigger on public.community_posts;
create trigger community_post_revoke_influence_trigger
before delete on public.community_posts
for each row execute function private.revoke_post_influence_before_delete();

create or replace function private.revoke_building_influence_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_likes integer;
begin
  select count(*) into v_likes from public.community_building_likes
    where building_id=old.id and user_id<>old.owner_id;
  if v_likes>0 then
    update public.player_progress
    set community_influence_points=greatest(0,community_influence_points-(v_likes*5)),updated_at=now()
    where auth_user_id=old.owner_id;
  end if;
  return old;
end;
$$;
drop trigger if exists community_building_revoke_influence_trigger on public.player_buildings;
create trigger community_building_revoke_influence_trigger
before delete on public.player_buildings
for each row execute function private.revoke_building_influence_before_delete();


create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  parent_comment_id uuid references public.community_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  explorer_id text not null,
  content text not null check (char_length(trim(content)) between 1 and 1000),
  status text not null default 'published' check (status in ('published','hidden','removed')),
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments(post_id,created_at);
alter table public.community_comments enable row level security;
drop policy if exists "Published comments are readable" on public.community_comments;
create policy "Published comments are readable" on public.community_comments
  for select to authenticated using (
    user_id=(select auth.uid()) or (
      status='published' and not exists(
        select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=user_id)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=user_id)
      )
    )
  );
drop policy if exists "Players can comment as themselves" on public.community_comments;
create policy "Players can comment as themselves" on public.community_comments
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists (
      select 1 from public.explorer_profiles p
      where p.auth_user_id=(select auth.uid()) and p.explorer_id=explorer_id
    )
    and exists(select 1 from public.community_posts p where p.id=post_id and p.status='published'
      and (p.author_user_id is null or not exists(select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=p.author_user_id)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=p.author_user_id))))
    and (parent_comment_id is null or exists(select 1 from public.community_comments pc
      where pc.id=parent_comment_id and pc.post_id=post_id and pc.status='published'))
  );
drop policy if exists "Players can remove their own comments" on public.community_comments;
create policy "Players can remove their own comments" on public.community_comments
  for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.community_comments to authenticated;

create table if not exists public.community_favorites (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
alter table public.community_favorites enable row level security;
drop policy if exists "Players manage their own favorites" on public.community_favorites;
create policy "Players manage their own favorites" on public.community_favorites
  for all to authenticated using (
    user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id and p.status='published')
  )
  with check (
    user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id and p.status='published')
  );
grant select,insert,delete on public.community_favorites to authenticated;


create table if not exists public.community_building_likes (
  building_id uuid not null references public.player_buildings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(building_id,user_id)
);
alter table public.community_building_likes enable row level security;
drop policy if exists "Building likes are readable" on public.community_building_likes;
create policy "Building likes are readable" on public.community_building_likes
  for select to authenticated using (true);
drop policy if exists "Players can like approved buildings once" on public.community_building_likes;
create policy "Players can like approved buildings once" on public.community_building_likes
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists(
      select 1 from public.player_buildings b where b.id=building_id
        and b.review_status='approved' and b.is_active=true
    ) and not exists(select 1 from public.community_user_blocks bl
      join public.player_buildings b on b.id=building_id
      where (bl.user_id=(select auth.uid()) and bl.blocked_user_id=b.owner_id)
         or (bl.blocked_user_id=(select auth.uid()) and bl.user_id=b.owner_id))
  );
drop policy if exists "Players can unlike buildings" on public.community_building_likes;
create policy "Players can unlike buildings" on public.community_building_likes
  for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.community_building_likes to authenticated;

create or replace function private.apply_building_like_influence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_owner uuid;
begin
  if tg_op='INSERT' then
    select owner_id into v_owner from public.player_buildings where id=new.building_id;
    if v_owner is not null and v_owner<>new.user_id then
      update public.player_progress set community_influence_points=community_influence_points+5,updated_at=now()
      where auth_user_id=v_owner;
    end if;
    return new;
  elsif tg_op='DELETE' then
    select owner_id into v_owner from public.player_buildings where id=old.building_id;
    if v_owner is not null and v_owner<>old.user_id then
      update public.player_progress set community_influence_points=greatest(0,community_influence_points-5),updated_at=now()
      where auth_user_id=v_owner;
    end if;
    return old;
  end if;
  return null;
end;
$$;
drop trigger if exists community_building_like_influence_trigger on public.community_building_likes;
create trigger community_building_like_influence_trigger
after insert or delete on public.community_building_likes
for each row execute function private.apply_building_like_influence();

create table if not exists public.community_building_comments (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.player_buildings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  explorer_id text not null,
  content text not null check(char_length(trim(content)) between 1 and 1000),
  status text not null default 'published' check(status in ('published','hidden','removed')),
  created_at timestamptz not null default now()
);
create index if not exists community_building_comments_idx on public.community_building_comments(building_id,created_at);
alter table public.community_building_comments enable row level security;
drop policy if exists "Approved building comments are readable" on public.community_building_comments;
create policy "Approved building comments are readable" on public.community_building_comments
  for select to authenticated using (
    status='published' and not exists(select 1 from public.community_user_blocks b
      where (b.user_id=(select auth.uid()) and b.blocked_user_id=user_id)
         or (b.blocked_user_id=(select auth.uid()) and b.user_id=user_id))
  );
drop policy if exists "Players can comment on approved buildings" on public.community_building_comments;
create policy "Players can comment on approved buildings" on public.community_building_comments
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists(
      select 1 from public.explorer_profiles p where p.auth_user_id=(select auth.uid()) and p.explorer_id=explorer_id
    ) and exists(select 1 from public.player_buildings b where b.id=building_id and b.review_status='approved' and b.is_active=true
      and not exists(select 1 from public.community_user_blocks bl
        where (bl.user_id=(select auth.uid()) and bl.blocked_user_id=b.owner_id)
           or (bl.blocked_user_id=(select auth.uid()) and bl.user_id=b.owner_id)))
  );
drop policy if exists "Players can remove their own building comments" on public.community_building_comments;
create policy "Players can remove their own building comments" on public.community_building_comments
  for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.community_building_comments to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('community-media','community-media',true,8388608,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set public=true,file_size_limit=8388608,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Community media is publicly readable" on storage.objects;
create policy "Community media is publicly readable" on storage.objects
  for select to public using (bucket_id='community-media');
drop policy if exists "Players upload their own community media" on storage.objects;
create policy "Players upload their own community media" on storage.objects
  for insert to authenticated with check (
    bucket_id='community-media' and (storage.foldername(name))[1]=(select auth.uid())::text
  );
drop policy if exists "Players delete their own community media" on storage.objects;
create policy "Players delete their own community media" on storage.objects
  for delete to authenticated using (
    bucket_id='community-media' and owner_id=(select auth.uid())::text
  );


create table if not exists public.community_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  receiver_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check(sender_user_id<>receiver_user_id)
);
create unique index if not exists community_friend_request_pending_idx
  on public.community_friend_requests(sender_user_id,receiver_user_id) where status='pending';
create index if not exists community_friend_request_receiver_idx
  on public.community_friend_requests(receiver_user_id,status,created_at desc);
alter table public.community_friend_requests enable row level security;
drop policy if exists "Participants can read friend requests" on public.community_friend_requests;
create policy "Participants can read friend requests" on public.community_friend_requests
  for select to authenticated using (
    sender_user_id=(select auth.uid()) or receiver_user_id=(select auth.uid())
  );
drop policy if exists "Players can send friend requests" on public.community_friend_requests;
create policy "Players can send friend requests" on public.community_friend_requests
  for insert to authenticated with check (
    sender_user_id=(select auth.uid()) and status='pending'
    and not exists(select 1 from public.community_user_blocks b
      where (b.user_id=(select auth.uid()) and b.blocked_user_id=receiver_user_id)
         or (b.blocked_user_id=(select auth.uid()) and b.user_id=receiver_user_id))
  );
drop policy if exists "Receivers can respond to friend requests" on public.community_friend_requests;
grant select,insert on public.community_friend_requests to authenticated;

create table if not exists public.community_friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_low,user_high),
  check(user_low<user_high)
);
alter table public.community_friendships enable row level security;
drop policy if exists "Friends can read their own friendship rows" on public.community_friendships;
create policy "Friends can read their own friendship rows" on public.community_friendships
  for select to authenticated using (
    user_low=(select auth.uid()) or user_high=(select auth.uid())
  );
grant select on public.community_friendships to authenticated;

create or replace function public.accept_community_friend_request(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid(); v_req public.community_friend_requests%rowtype; v_low uuid; v_high uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_req from public.community_friend_requests where id=p_request_id for update;
  if not found or v_req.receiver_user_id<>v_user or v_req.status<>'pending' then
    raise exception 'Friend request unavailable';
  end if;
  v_low:=least(v_req.sender_user_id,v_req.receiver_user_id);
  v_high:=greatest(v_req.sender_user_id,v_req.receiver_user_id);
  insert into public.community_friendships(user_low,user_high) values(v_low,v_high) on conflict do nothing;
  update public.community_friend_requests set status='accepted',responded_at=now() where id=p_request_id;
  return jsonb_build_object('success',true);
end;
$$;
revoke all on function public.accept_community_friend_request(uuid) from public;
grant execute on function public.accept_community_friend_request(uuid) to authenticated;


create or replace function public.respond_community_friend_request(p_request_id uuid,p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid(); v_req public.community_friend_requests%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_req from public.community_friend_requests where id=p_request_id for update;
  if not found or v_req.receiver_user_id<>v_user or v_req.status<>'pending' then
    raise exception 'Friend request unavailable';
  end if;
  if p_accept then
    insert into public.community_friendships(user_low,user_high)
    values(least(v_req.sender_user_id,v_req.receiver_user_id),greatest(v_req.sender_user_id,v_req.receiver_user_id))
    on conflict do nothing;
  end if;
  update public.community_friend_requests set status=case when p_accept then 'accepted' else 'rejected' end,
    responded_at=now() where id=p_request_id;
  return jsonb_build_object('success',true,'accepted',p_accept);
end;
$$;
revoke all on function public.respond_community_friend_request(uuid,boolean) from public;
grant execute on function public.respond_community_friend_request(uuid,boolean) to authenticated;

create or replace function public.remove_community_friend(p_friend_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null or p_friend_user_id is null or p_friend_user_id=v_user then raise exception 'Invalid friend'; end if;
  delete from public.community_friendships
  where user_low=least(v_user,p_friend_user_id) and user_high=greatest(v_user,p_friend_user_id);
  return jsonb_build_object('success',true);
end;
$$;
revoke all on function public.remove_community_friend(uuid) from public;
grant execute on function public.remove_community_friend(uuid) to authenticated;

create table if not exists public.community_dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_low,user_high),
  check(user_low<user_high)
);
alter table public.community_dm_threads enable row level security;
drop policy if exists "DM thread members can read" on public.community_dm_threads;
create policy "DM thread members can read" on public.community_dm_threads
  for select to authenticated using (
    (user_low=(select auth.uid()) or user_high=(select auth.uid()))
    and exists(select 1 from public.community_friendships f where f.user_low=community_dm_threads.user_low and f.user_high=community_dm_threads.user_high)
    and not exists(select 1 from public.community_user_blocks b
      where (b.user_id=(select auth.uid()) and b.blocked_user_id=
        case when user_low=(select auth.uid()) then user_high else user_low end)
         or (b.blocked_user_id=(select auth.uid()) and b.user_id=
        case when user_low=(select auth.uid()) then user_high else user_low end))
  );
drop policy if exists "Friends can create DM threads" on public.community_dm_threads;
create policy "Friends can create DM threads" on public.community_dm_threads
  for insert to authenticated with check (
    (user_low=(select auth.uid()) or user_high=(select auth.uid()))
    and exists(select 1 from public.community_friendships f
      where f.user_low=community_dm_threads.user_low and f.user_high=community_dm_threads.user_high)
    and not exists(select 1 from public.community_user_blocks b
      where (b.user_id=(select auth.uid()) and b.blocked_user_id=
        case when user_low=(select auth.uid()) then user_high else user_low end)
         or (b.blocked_user_id=(select auth.uid()) and b.user_id=
        case when user_low=(select auth.uid()) then user_high else user_low end))
  );
grant select,insert on public.community_dm_threads to authenticated;



create table if not exists public.community_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.community_dm_threads(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists community_dm_messages_thread_idx on public.community_dm_messages(thread_id,created_at);
alter table public.community_dm_messages enable row level security;
drop policy if exists "DM members can read messages" on public.community_dm_messages;
create policy "DM members can read messages" on public.community_dm_messages
  for select to authenticated using (
    exists(select 1 from public.community_dm_threads t where t.id=thread_id
      and (t.user_low=(select auth.uid()) or t.user_high=(select auth.uid()))
      and exists(select 1 from public.community_friendships f where f.user_low=t.user_low and f.user_high=t.user_high)
      and not exists(
        select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=
          case when t.user_low=(select auth.uid()) then t.user_high else t.user_low end)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=
          case when t.user_low=(select auth.uid()) then t.user_high else t.user_low end)
      ))
  );
drop policy if exists "DM members can send messages" on public.community_dm_messages;
create policy "DM members can send messages" on public.community_dm_messages
  for insert to authenticated with check (
    sender_user_id=(select auth.uid()) and exists(
      select 1 from public.community_dm_threads t
      where t.id=thread_id and (t.user_low=(select auth.uid()) or t.user_high=(select auth.uid()))
      and exists(select 1 from public.community_friendships f where f.user_low=t.user_low and f.user_high=t.user_high)
      and not exists(select 1 from public.community_user_blocks b
        where (b.user_id=(select auth.uid()) and b.blocked_user_id=
          case when t.user_low=(select auth.uid()) then t.user_high else t.user_low end)
           or (b.blocked_user_id=(select auth.uid()) and b.user_id=
          case when t.user_low=(select auth.uid()) then t.user_high else t.user_low end))
    )
  );
grant select,insert on public.community_dm_messages to authenticated;



create table if not exists public.community_user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid references auth.users(id) on delete set null,
  post_id uuid references public.community_posts(id) on delete set null,
  comment_id uuid references public.community_comments(id) on delete set null,
  message_id uuid references public.community_dm_messages(id) on delete set null,
  reason text not null check (reason in ('spam','harassment','inappropriate','impersonation','other')),
  details text not null default '' check (char_length(details)<=1000),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
alter table public.community_user_reports enable row level security;
drop policy if exists "Players can submit reports" on public.community_user_reports;
create policy "Players can submit reports" on public.community_user_reports
  for insert to authenticated with check (reporter_user_id=(select auth.uid()));
drop policy if exists "Players can read their own reports" on public.community_user_reports;
create policy "Players can read their own reports" on public.community_user_reports
  for select to authenticated using (reporter_user_id=(select auth.uid()));
grant select,insert on public.community_user_reports to authenticated;

create table if not exists private.pk_question_bank (
  id uuid primary key default gen_random_uuid(),
  source_word_id text not null,
  question_type text not null check(question_type in ('meaning','reading')),
  vocab_level integer not null check(vocab_level between 1 and 10000),
  prompt text not null,
  options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
  correct_option smallint not null check(correct_option between 0 and 3),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(source_word_id,question_type)
);
alter table private.pk_question_bank enable row level security;
revoke all on private.pk_question_bank from anon,authenticated;

insert into private.pk_question_bank(source_word_id,question_type,vocab_level,prompt,options,correct_option)
select w.word_id,'meaning',
  case when w.difficulty=1 then 2000 when w.difficulty=2 then 5000 else 10000 end,
  w.word,w.options,w.correct_option
from private.vocabulary_word_bank w
where w.active=true and nullif(trim(w.word),'') is not null and jsonb_array_length(w.options)=4
on conflict(source_word_id,question_type) do update set
  vocab_level=excluded.vocab_level,prompt=excluded.prompt,options=excluded.options,correct_option=excluded.correct_option,active=true;

insert into private.pk_question_bank(source_word_id,question_type,vocab_level,prompt,options,correct_option)
select w.word_id,'reading',
  case when w.difficulty=1 then 2000 when w.difficulty=2 then 5000 else 10000 end,
  regexp_replace(w.example_en,'\m'||w.word||'\M','_____','gi'),
  to_jsonb(p.opts),
  array_position(p.opts,w.word)::smallint-1
from private.vocabulary_word_bank w
cross join lateral (
  select array_agg(x.word order by x.rn) as opts
  from (
    select c.word,row_number() over(order by (c.word=w.word) desc,random()) rn
    from (
      select w.word as word
      union
      (select b.word from private.vocabulary_word_bank b
       where b.active=true and b.word<>w.word 
       order by random() limit 3)
    ) c
  ) x
) p
where w.active=true and nullif(trim(w.example_en),'') is not null
  and position(lower(w.word) in lower(w.example_en))>0
  and cardinality(p.opts)=4
on conflict(source_word_id,question_type) do update set
  vocab_level=excluded.vocab_level,prompt=excluded.prompt,options=excluded.options,correct_option=excluded.correct_option,active=true;

create table if not exists public.pk_matches (
  id uuid primary key default gen_random_uuid(),
  challenger_user_id uuid not null references auth.users(id) on delete cascade,
  opponent_user_id uuid references auth.users(id) on delete cascade,
  opponent_ai_id uuid references public.ai_players(id),
  challenge_type text not null check(challenge_type in ('public','friend','ai')),
  status text not null default 'open' check(status in ('open','ready','in_progress','completed','cancelled','invalid')),
  max_vocab_level integer not null default 2000 check(max_vocab_level between 1 and 10000),
  question_count smallint not null default 20 check(question_count=20),
  time_limit_seconds smallint not null default 150 check(time_limit_seconds=150),
  started_at timestamptz,
  completed_at timestamptz,
  winner_user_id uuid references auth.users(id) on delete set null,
  challenger_score integer,
  opponent_score integer,
  result_card jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check(opponent_user_id is null or opponent_ai_id is null),
  check(opponent_user_id is null or opponent_user_id<>challenger_user_id)
);
create index if not exists pk_matches_challenger_day_idx on public.pk_matches(challenger_user_id,completed_at desc);
create index if not exists pk_matches_opponent_day_idx on public.pk_matches(opponent_user_id,completed_at desc);
alter table public.pk_matches enable row level security;
drop policy if exists "Players can read their own matches and public challenges" on public.pk_matches;
create policy "Players can read their own matches and public challenges" on public.pk_matches
  for select to authenticated using (
    challenger_user_id=(select auth.uid()) or opponent_user_id=(select auth.uid())
    or (challenge_type='public' and status='open')
  );
grant select on public.pk_matches to authenticated;

create table if not exists private.pk_match_questions (
  match_id uuid not null references public.pk_matches(id) on delete cascade,
  question_no smallint not null check(question_no between 1 and 20),
  question_type text not null,
  vocab_level integer not null,
  prompt text not null,
  options jsonb not null,
  correct_option smallint not null check(correct_option between 0 and 3),
  primary key(match_id,question_no)
);
alter table private.pk_match_questions enable row level security;
revoke all on private.pk_match_questions from anon,authenticated;

create table if not exists private.pk_match_answers (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.pk_matches(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  ai_player_id uuid references public.ai_players(id),
  question_no smallint not null,
  selected_option smallint not null,
  is_correct boolean not null,
  elapsed_ms integer not null default 0,
  answered_at timestamptz not null default now(),
  check ((user_id is not null and ai_player_id is null) or (user_id is null and ai_player_id is not null))
);
create unique index if not exists pk_match_answers_user_unique on private.pk_match_answers(match_id,user_id,question_no) where user_id is not null;
create unique index if not exists pk_match_answers_ai_unique on private.pk_match_answers(match_id,ai_player_id,question_no) where ai_player_id is not null;
alter table private.pk_match_answers enable row level security;
revoke all on private.pk_match_answers from anon,authenticated;



insert into private.player_event_milestones(auth_user_id,vocabulary_milestone,influence_milestone)
select pp.auth_user_id,
  case when pp.vocabulary_estimate>=10000 then (pp.vocabulary_estimate/1000)*1000 else 0 end,
  case when (coalesce((select sum(b.influence_points) from public.player_buildings b where b.owner_id=pp.auth_user_id and b.is_active=true),0)
      +coalesce(pp.community_influence_points,0)
      +coalesce((select sum(s.game_influence) from public.heritage_site_registrations r
        join public.explorer_profiles ep on ep.explorer_id=r.explorer_id
        join public.world_heritage_sites s on s.id=r.site_id
        where ep.auth_user_id=pp.auth_user_id and r.status='approved'),0))>=10000
    then ((coalesce((select sum(b.influence_points) from public.player_buildings b where b.owner_id=pp.auth_user_id and b.is_active=true),0)
      +coalesce(pp.community_influence_points,0)
      +coalesce((select sum(s.game_influence) from public.heritage_site_registrations r
        join public.explorer_profiles ep on ep.explorer_id=r.explorer_id
        join public.world_heritage_sites s on s.id=r.site_id
        where ep.auth_user_id=pp.auth_user_id and r.status='approved'),0))/1000)*1000
    else 0 end
from public.player_progress pp
on conflict(auth_user_id) do nothing;

create or replace function private.publish_world_event(
  p_event_key text,p_event_type text,p_title text,p_body text,
  p_user_id uuid,p_explorer_id text,p_threshold integer,p_duration_hours integer,p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_event_id uuid; v_ai uuid;
begin
  insert into public.world_events(event_key,event_type,title,body,related_user_id,related_explorer_id,threshold_value,started_at,ends_at,metadata)
  values(p_event_key,p_event_type,p_title,p_body,p_user_id,p_explorer_id,p_threshold,now(),
    now()+make_interval(hours=>p_duration_hours),coalesce(p_metadata,'{}'::jsonb))
  on conflict(event_key) do nothing returning id into v_event_id;
  if v_event_id is null then
    select id into v_event_id from public.world_events where event_key=p_event_key;
    return v_event_id;
  end if;
  select id into v_ai from public.ai_players where code='NEW_EARTH_AI';
  insert into public.community_posts(author_type,ai_player_id,post_type,content,world_event_id,status)
  values('ai',v_ai,'system',p_title||E'\\n'||p_body,v_event_id,'published');
  return v_event_id;
end;
$$;

create or replace function private.check_player_world_milestones(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.explorer_profiles%rowtype;
  v_progress public.player_progress%rowtype;
  v_milestone private.player_event_milestones%rowtype;
  v_vocab integer;
  v_influence bigint;
  v_next integer;
begin
  if p_user_id is null then return; end if;
  select * into v_profile from public.explorer_profiles where auth_user_id=p_user_id;
  select * into v_progress from public.player_progress where auth_user_id=p_user_id;
  if not found then return; end if;
  select coalesce(sum(b.influence_points),0) into v_influence
    from public.player_buildings b where b.owner_id=p_user_id and b.is_active=true;
  v_influence:=v_influence+coalesce(v_progress.community_influence_points,0);
  if v_profile.explorer_id is not null then
    select v_influence+coalesce(sum(s.game_influence),0) into v_influence
    from public.heritage_site_registrations r
    join public.world_heritage_sites s on s.id=r.site_id
    where r.explorer_id=v_profile.explorer_id and r.status='approved';
  end if;
  insert into private.player_event_milestones(auth_user_id,vocabulary_milestone,influence_milestone)
  values(p_user_id,0,0) on conflict(auth_user_id) do nothing;
  select * into v_milestone from private.player_event_milestones where auth_user_id=p_user_id for update;
  v_vocab:=coalesce(v_progress.vocabulary_estimate,0);
  v_next:=case when v_milestone.vocabulary_milestone<10000 then 10000 else v_milestone.vocabulary_milestone+1000 end;
  while v_next<=v_vocab loop
    perform private.publish_world_event(
      'vocabulary:'||p_user_id::text||':'||v_next::text,'vocabulary_milestone',
      '词汇突破 '||to_char(v_next,'FM999,999')||'！',
      coalesce(v_profile.nickname,'一位探索者')||' 已通过系统测评达到 '||to_char(v_next,'FM999,999')||' 词级。新的知识边界正在开启。',
      p_user_id,v_profile.explorer_id,v_next,2,jsonb_build_object('vocabulary_estimate',v_next)
    );
    update private.player_event_milestones set vocabulary_milestone=v_next,updated_at=now() where auth_user_id=p_user_id;
    v_next:=v_next+1000;
  end loop;
  v_next:=case when v_milestone.influence_milestone<10000 then 10000 else v_milestone.influence_milestone+1000 end;
  while v_next<=v_influence loop
    perform private.publish_world_event(
      'influence:'||p_user_id::text||':'||v_next::text,'influence_milestone',
      '文明影响力突破 '||to_char(v_next,'FM999,999')||'！',
      coalesce(v_profile.nickname,'一位探索者')||' 的个人文明影响力已达到 '||to_char(v_next,'FM999,999')||'。这份贡献已载入 NEW EARTH 的历史。',
      p_user_id,v_profile.explorer_id,v_next,24,jsonb_build_object('influence_total',v_next)
    );
    update private.player_event_milestones set influence_milestone=v_next,updated_at=now() where auth_user_id=p_user_id;
    v_next:=v_next+1000;
  end loop;
end;
$$;

create or replace function private.player_progress_milestone_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_player_world_milestones(new.auth_user_id);
  return new;
end;
$$;
drop trigger if exists player_progress_milestone_event_trigger on public.player_progress;
create trigger player_progress_milestone_event_trigger
after update of vocabulary_estimate,community_influence_points on public.player_progress
for each row execute function private.player_progress_milestone_trigger();

create or replace function private.player_building_approval_event_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_profile public.explorer_profiles%rowtype;
begin
  if tg_op='UPDATE' and new.review_status='approved' and old.review_status is distinct from 'approved' then
    select * into v_profile from public.explorer_profiles where auth_user_id=new.owner_id;
    perform private.publish_world_event(
      'building-approved:'||new.id::text,'building_approved',
      '玩家建筑正式收录：'||new.name,
      coalesce(v_profile.nickname,'一位探索者')||' 的原创建筑《'||new.name||'》已通过审核，正式收录为 NEW EARTH 玩家文明地标。',
      new.owner_id,new.explorer_id,null,24,jsonb_build_object('building_id',new.id,'building_name',new.name)
    );
  end if;
  perform private.check_player_world_milestones(new.owner_id);
  return new;
end;
$$;
drop trigger if exists player_building_approval_world_event_trigger on public.player_buildings;
create trigger player_building_approval_world_event_trigger
after insert or update of review_status,influence_points,is_active on public.player_buildings
for each row execute function private.player_building_approval_event_trigger();

create or replace function private.heritage_registration_world_event_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid; v_site public.world_heritage_sites%rowtype;
begin
  if tg_op='UPDATE' and new.status='approved' and old.status is distinct from 'approved' then
    select auth_user_id into v_user from public.community_member_directory where explorer_id=new.explorer_id;
    select * into v_site from public.world_heritage_sites where id=new.site_id;
    perform private.publish_world_event(
      'heritage-approved:'||new.id::text,'heritage_approved',
      '文明遗址档案审核通过：'||coalesce(v_site.name_zh,v_site.name_en,'世界遗产'),
      coalesce(new.explorer_id,'一位探索者')||' 提交的《'||coalesce(v_site.name_zh,v_site.name_en,'世界遗产')||'》档案已通过审核，现已正式收录。',
      v_user,new.explorer_id,null,24,jsonb_build_object('registration_id',new.id,'site_id',new.site_id)
    );
    if v_user is not null then perform private.check_player_world_milestones(v_user); end if;
  end if;
  return new;
end;
$$;
drop trigger if exists heritage_registration_world_event_trigger on public.heritage_site_registrations;
create trigger heritage_registration_world_event_trigger
after insert or update of status on public.heritage_site_registrations
for each row execute function private.heritage_registration_world_event_trigger();


create or replace function private.pk_fill_questions(p_match_id uuid,p_level integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  delete from private.pk_match_questions where match_id=p_match_id;
  with selected as (
    (select * from private.pk_question_bank where active and question_type='meaning' and vocab_level<=p_level order by random() limit 12)
    union all
    (select * from private.pk_question_bank where active and question_type='reading' and vocab_level<=p_level order by random() limit 8)
  ), ordered as (
    select row_number() over(order by vocab_level,random())::smallint as n,* from selected
  )
  insert into private.pk_match_questions(match_id,question_no,question_type,vocab_level,prompt,options,correct_option)
  select p_match_id,n,question_type,vocab_level,prompt,options,correct_option from ordered;
  get diagnostics v_count=row_count;
  return v_count;
end;
$$;


create or replace function public.create_community_pk_challenge(p_opponent_user_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid(); v_type text; v_match public.pk_matches%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_opponent_user_id=v_user then raise exception '不能向自己发起挑战'; end if;
  if exists(select 1 from public.pk_matches where status in ('open','ready','in_progress')
      and (challenger_user_id=v_user or opponent_user_id=v_user)) then
    raise exception '请先完成或取消当前进行中的比赛。';
  end if;
  if (select count(*) from public.pk_matches where completed_at>=date_trunc('day',timezone('utc',now())) at time zone 'utc'
      and (challenger_user_id=v_user or opponent_user_id=v_user))>=5 then
    raise exception '今日已完成5局PK，明天再来挑战。';
  end if;
  if p_opponent_user_id is null then
    v_type:='public';
  else
    v_type:='friend';
    if not exists(select 1 from public.community_friendships f
      where f.user_low=least(v_user,p_opponent_user_id) and f.user_high=greatest(v_user,p_opponent_user_id)) then
      raise exception '只能向已成为好友的玩家发起好友PK。';
    end if;
    if exists(select 1 from public.pk_matches where status in ('open','ready','in_progress')
       and (challenger_user_id=p_opponent_user_id or opponent_user_id=p_opponent_user_id)) then
      raise exception '对方当前已有进行中的比赛。';
    end if;
  end if;
  insert into public.pk_matches(challenger_user_id,opponent_user_id,challenge_type,status,max_vocab_level)
  values(v_user,p_opponent_user_id,v_type,'open',2000) returning * into v_match;
  return jsonb_build_object('match_id',v_match.id,'status','open','challenge_type',v_type);
end;
$$;
revoke all on function public.create_community_pk_challenge(uuid) from public;
grant execute on function public.create_community_pk_challenge(uuid) to authenticated;

create or replace function public.accept_community_pk_challenge(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype;
  v_level integer; v_count integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id for update;
  if not found or v_match.status<>'open' or v_match.challenge_type not in ('public','friend') then
    raise exception '挑战已失效或已经开始。';
  end if;
  if v_match.challenger_user_id=v_user then raise exception '不能接受自己发起的挑战。'; end if;
  if v_match.challenge_type='friend' and v_match.opponent_user_id<>v_user then
    raise exception '这是一场定向好友挑战。';
  end if;
  if v_match.challenge_type='public' and v_match.opponent_user_id is not null then
    raise exception '挑战已经有人加入。';
  end if;
  if exists(select 1 from public.pk_matches where id<>p_match_id and status in ('open','ready','in_progress')
      and (challenger_user_id=v_user or opponent_user_id=v_user)) then
    raise exception '请先完成或取消当前进行中的比赛。';
  end if;
  if (select count(*) from public.pk_matches where completed_at>=date_trunc('day',timezone('utc',now())) at time zone 'utc'
      and (challenger_user_id=v_user or opponent_user_id=v_user))>=5
     or (select count(*) from public.pk_matches where completed_at>=date_trunc('day',timezone('utc',now())) at time zone 'utc'
      and (challenger_user_id=v_match.challenger_user_id or opponent_user_id=v_match.challenger_user_id))>=5 then
    raise exception '挑战双方至少有一方已完成今日5局PK。';
  end if;
  select least(10000,greatest(2000,
    coalesce((select vocabulary_estimate from public.player_progress where auth_user_id=v_user),0),
    coalesce((select vocabulary_estimate from public.player_progress where auth_user_id=v_match.challenger_user_id),0)))
    into v_level;
  update public.pk_matches set opponent_user_id=v_user,status='in_progress',started_at=now(),max_vocab_level=v_level
    where id=p_match_id returning * into v_match;
  v_count:=private.pk_fill_questions(p_match_id,v_level);
  if v_count<>20 then
    update public.pk_matches set status='invalid' where id=p_match_id;
    raise exception '当前固定题库不足20题，比赛已作废。';
  end if;
  return jsonb_build_object('match_id',p_match_id,'status','in_progress','max_vocab_level',v_level,
    'question_count',20,'time_limit_seconds',150);
end;
$$;
revoke all on function public.accept_community_pk_challenge(uuid) from public;
grant execute on function public.accept_community_pk_challenge(uuid) to authenticated;


create or replace function public.create_ai_pk_match()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid:=auth.uid();
  v_ai uuid;
  v_level integer;
  v_match public.pk_matches%rowtype;
  v_count integer;
  q record;
  v_ai_choice integer;
  v_ai_elapsed integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if exists(select 1 from public.pk_matches where status in ('open','ready','in_progress') and
      (challenger_user_id=v_user or opponent_user_id=v_user)) then
    raise exception '请先完成或取消当前进行中的比赛。';
  end if;
  if (select count(*) from public.pk_matches where completed_at>=date_trunc('day',timezone('utc',now())) at time zone 'utc'
      and (challenger_user_id=v_user or opponent_user_id=v_user))>=5 then
    raise exception '今日已完成5局PK，明天再来挑战。';
  end if;
  select id into v_ai from public.ai_players where code='NEW_EARTH_AI' and is_active=true;
  if v_ai is null then raise exception 'Official AI player is unavailable'; end if;
  select least(10000,greatest(2000,coalesce(vocabulary_estimate,0),10000))
    into v_level from public.player_progress where auth_user_id=v_user;
  insert into public.pk_matches(challenger_user_id,opponent_ai_id,challenge_type,status,max_vocab_level,started_at)
  values(v_user,v_ai,'ai','in_progress',v_level,now()) returning * into v_match;
  v_count:=private.pk_fill_questions(v_match.id,v_level);
  if v_count<>20 then
    delete from public.pk_matches where id=v_match.id;
    raise exception '当前固定题库不足20题（需要12道词义题与8道阅读题）。';
  end if;
  v_ai_elapsed:=0;
  for q in select * from private.pk_match_questions where match_id=v_match.id order by question_no loop
    if random()<0.90 then
      v_ai_choice:=q.correct_option;
    else
      v_ai_choice:=floor(random()*3)::integer;
      if v_ai_choice>=q.correct_option then v_ai_choice:=v_ai_choice+1; end if;
    end if;
    v_ai_elapsed:=v_ai_elapsed+900+floor(random()*1500)::integer;
    insert into private.pk_match_answers(match_id,ai_player_id,question_no,selected_option,is_correct,elapsed_ms)
    values(v_match.id,v_ai,q.question_no,v_ai_choice,v_ai_choice=q.correct_option,v_ai_elapsed);
  end loop;
  return jsonb_build_object('match_id',v_match.id,'status',v_match.status,'max_vocab_level',v_level,
    'question_count',20,'time_limit_seconds',150,'ai_name','NEW EARTH AI');
end;
$$;
revoke all on function public.create_ai_pk_match() from public;
grant execute on function public.create_ai_pk_match() to authenticated;

create or replace function public.get_pk_match_questions(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id
    and (challenger_user_id=v_user or opponent_user_id=v_user);
  if not found then raise exception 'Match not found'; end if;
  return jsonb_build_object('match_id',p_match_id,'max_vocab_level',v_match.max_vocab_level,
    'time_limit_seconds',v_match.time_limit_seconds,'started_at',v_match.started_at,
    'answered_count',(select count(*) from private.pk_match_answers a where a.match_id=p_match_id and a.user_id=v_user),
    'questions',(select jsonb_agg(jsonb_build_object('question_no',q.question_no,'question_type',q.question_type,
      'vocab_level',q.vocab_level,'prompt',q.prompt,'options',q.options) order by q.question_no)
      from private.pk_match_questions q where q.match_id=p_match_id));
end;
$$;
revoke all on function public.get_pk_match_questions(uuid) from public;
grant execute on function public.get_pk_match_questions(uuid) to authenticated;

create or replace function public.submit_pk_answer(p_match_id uuid,p_question_no integer,p_selected_option integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype; v_q private.pk_match_questions%rowtype; v_answered integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_question_no not between 1 and 20 or p_selected_option not between 0 and 3 then raise exception 'Invalid answer'; end if;
  select * into v_match from public.pk_matches where id=p_match_id
    and (challenger_user_id=v_user or opponent_user_id=v_user) for update;
  if not found or v_match.status<>'in_progress' then raise exception 'Match unavailable'; end if;
  if now()>v_match.started_at+make_interval(secs=>v_match.time_limit_seconds) then raise exception '答题时间已结束。'; end if;
  select count(*) into v_answered from private.pk_match_answers where match_id=p_match_id and user_id=v_user;
  if p_question_no<>v_answered+1 then raise exception '请按顺序完成题目。'; end if;
  select * into v_q from private.pk_match_questions where match_id=p_match_id and question_no=p_question_no;
  if not found then raise exception 'Question unavailable'; end if;
  insert into private.pk_match_answers(match_id,user_id,question_no,selected_option,is_correct,elapsed_ms)
  values(p_match_id,v_user,p_question_no,p_selected_option,p_selected_option=v_q.correct_option,
    greatest(0,least(150000,extract(epoch from (now()-v_match.started_at))*1000)::integer));
  return jsonb_build_object('accepted',true,'question_no',p_question_no);
end;
$$;
revoke all on function public.submit_pk_answer(uuid,integer,integer) from public;
grant execute on function public.submit_pk_answer(uuid,integer,integer) to authenticated;

create or replace function public.finish_community_pk_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype;
  v_c_count integer; v_o_count integer; v_c_correct integer; v_o_correct integer;
  v_c_elapsed integer; v_o_elapsed integer; v_c_score integer; v_o_score integer;
  v_winner uuid; v_reward integer:=100; v_balance bigint; v_result jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id
    and (challenger_user_id=v_user or opponent_user_id=v_user) for update;
  if not found or v_match.challenge_type='ai' then raise exception 'Match not found'; end if;
  if v_match.status='completed' then return v_match.result_card; end if;
  if v_match.status<>'in_progress' or v_match.opponent_user_id is null then raise exception 'Match is not active'; end if;
  select count(*),count(*) filter(where is_correct),coalesce(max(elapsed_ms),150000)
    into v_c_count,v_c_correct,v_c_elapsed from private.pk_match_answers
    where match_id=p_match_id and user_id=v_match.challenger_user_id;
  select count(*),count(*) filter(where is_correct),coalesce(max(elapsed_ms),150000)
    into v_o_count,v_o_correct,v_o_elapsed from private.pk_match_answers
    where match_id=p_match_id and user_id=v_match.opponent_user_id;
  if (v_c_count<20 or v_o_count<20) and now()<v_match.started_at+make_interval(secs=>v_match.time_limit_seconds) then
    raise exception '双方尚未完成答题，且比赛时间尚未结束。';
  end if;
  v_c_score:=v_c_correct*1000+greatest(0,150-floor(v_c_elapsed/1000.0))*2;
  v_o_score:=v_o_correct*1000+greatest(0,150-floor(v_o_elapsed/1000.0))*2;
  if v_c_correct>v_o_correct or (v_c_correct=v_o_correct and v_c_elapsed<v_o_elapsed) then
    v_winner:=v_match.challenger_user_id;
  elsif v_o_correct>v_c_correct or (v_c_correct=v_o_correct and v_o_elapsed<v_c_elapsed) then
    v_winner:=v_match.opponent_user_id;
  end if;
  if v_winner is not null then
    update public.player_progress set nec_balance=nec_balance+v_reward,updated_at=now()
      where auth_user_id=v_winner returning nec_balance into v_balance;
    insert into private.nec_transactions(auth_user_id,amount,transaction_type,reference_id,description,metadata)
      values(v_winner,v_reward,'pk_victory',p_match_id,'词汇PK胜利奖励',
        jsonb_build_object('challenger_correct',v_c_correct,'opponent_correct',v_o_correct));
  end if;
  v_result:=jsonb_build_object('match_id',p_match_id,'challenger_user_id',v_match.challenger_user_id,'opponent_user_id',v_match.opponent_user_id,'challenger_correct',v_c_correct,'opponent_correct',v_o_correct,
    'challenger_score',v_c_score,'opponent_score',v_o_score,'challenger_elapsed_ms',v_c_elapsed,
    'opponent_elapsed_ms',v_o_elapsed,'max_vocab_level',v_match.max_vocab_level,
    'winner_user_id',v_winner,'nec_reward',case when v_winner is null then 0 else v_reward end);
  update public.pk_matches set status='completed',completed_at=now(),winner_user_id=v_winner,
    challenger_score=v_c_score,opponent_score=v_o_score,result_card=v_result where id=p_match_id;
  return v_result;
end;
$$;
revoke all on function public.finish_community_pk_match(uuid) from public;
grant execute on function public.finish_community_pk_match(uuid) to authenticated;


create or replace function public.cancel_ai_pk_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  update public.pk_matches set status='cancelled'
  where id=p_match_id and challenger_user_id=v_user and challenge_type='ai'
    and status='in_progress'
    and not exists(select 1 from private.pk_match_answers a where a.match_id=p_match_id and a.user_id=v_user);
  if not found then raise exception '比赛已开始作答，不能取消，或比赛不存在。'; end if;
  return jsonb_build_object('success',true);
end;
$$;
revoke all on function public.cancel_ai_pk_match(uuid) from public;
grant execute on function public.cancel_ai_pk_match(uuid) to authenticated;

create or replace function public.finish_ai_pk_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype; v_ai uuid;
  v_human_correct integer; v_ai_correct integer; v_human_elapsed integer; v_ai_elapsed integer;
  v_human_score integer; v_ai_score integer; v_won boolean; v_reward integer:=0; v_balance bigint;
  v_total integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id and challenger_user_id=v_user for update;
  if not found or v_match.challenge_type<>'ai' then raise exception 'AI match not found'; end if;
  if v_match.status='completed' then return v_match.result_card; end if;
  select count(*),count(*) filter(where is_correct),
    coalesce(max(elapsed_ms),150000)
    into v_total,v_human_correct,v_human_elapsed
    from private.pk_match_answers where match_id=p_match_id and user_id=v_user;
  if v_total<20 and now()<v_match.started_at+make_interval(secs=>v_match.time_limit_seconds) then
    raise exception '尚未完成20题，或比赛时间尚未结束。';
  end if;
  select id into v_ai from public.ai_players where code='NEW_EARTH_AI';
  select count(*) filter(where is_correct),coalesce(max(elapsed_ms),0)
    into v_ai_correct,v_ai_elapsed
    from private.pk_match_answers where match_id=p_match_id and ai_player_id=v_ai;
  v_human_score:=v_human_correct*1000+greatest(0,150-floor(v_human_elapsed/1000.0))*2;
  v_ai_score:=v_ai_correct*1000+greatest(0,150-floor(v_ai_elapsed/1000.0))*2;
  v_won:=v_human_correct>v_ai_correct or (v_human_correct=v_ai_correct and
    (v_human_elapsed<v_ai_elapsed or (v_human_elapsed=v_ai_elapsed and v_human_score>v_ai_score)));
  if v_won then
    v_reward:=100;
    update public.player_progress set nec_balance=nec_balance+v_reward,updated_at=now()
    where auth_user_id=v_user returning nec_balance into v_balance;
    insert into private.nec_transactions(auth_user_id,amount,transaction_type,reference_id,description,metadata)
    values(v_user,v_reward,'pk_ai_victory',p_match_id,'战胜 NEW EARTH AI 的竞技奖励',
      jsonb_build_object('opponent','NEW EARTH AI','human_score',v_human_score,'ai_score',v_ai_score));
  else
    select nec_balance into v_balance from public.player_progress where auth_user_id=v_user;
  end if;
  update public.pk_matches set status='completed',completed_at=now(),
    challenger_score=v_human_score,opponent_score=v_ai_score,
    result_card=jsonb_build_object('match_id',p_match_id,'opponent','NEW EARTH AI',
      'human_correct',v_human_correct,'ai_correct',v_ai_correct,'human_score',v_human_score,
      'ai_score',v_ai_score,'human_elapsed_ms',v_human_elapsed,'ai_elapsed_ms',v_ai_elapsed,
      'max_vocab_level',v_match.max_vocab_level,'nec_reward',v_reward,'nec_balance',v_balance,
      'winner',case when v_won then 'player' else 'NEW EARTH AI' end)
  where id=p_match_id returning * into v_match;
  return v_match.result_card;
end;
$$;
revoke all on function public.finish_ai_pk_match(uuid) from public;
grant execute on function public.finish_ai_pk_match(uuid) to authenticated;


create or replace function public.cancel_community_pk_challenge(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  update public.pk_matches set status='cancelled'
  where id=p_match_id and challenger_user_id=v_user and status='open';
  if not found then raise exception 'Only the creator can cancel an open challenge'; end if;
  return jsonb_build_object('success',true);
end;
$$;
revoke all on function public.cancel_community_pk_challenge(uuid) from public;
grant execute on function public.cancel_community_pk_challenge(uuid) to authenticated;


create table if not exists public.community_pk_notifications (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.pk_matches(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(match_id)
);
alter table public.community_pk_notifications enable row level security;
revoke all on public.community_pk_notifications from anon,authenticated;


create unique index if not exists community_posts_pk_result_unique
  on public.community_posts(pk_match_id) where pk_match_id is not null and post_type='system';

create or replace function private.publish_pk_result_to_community()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_ai uuid; v_winner text; v_body text;
begin
  if tg_op='UPDATE' and new.status='completed' and old.status is distinct from 'completed' then
    select id into v_ai from public.ai_players where code='NEW_EARTH_AI';
    v_winner:=coalesce(new.result_card->>'winner','');
    if new.challenge_type='ai' then
      v_body:='NEW EARTH AI 竞技赛已完成。'||E'\\n'||'玩家正确题数：'||coalesce(new.result_card->>'human_correct','0')||
        '；AI正确题数：'||coalesce(new.result_card->>'ai_correct','0')||
        '。'||case when v_winner='player' then '探索者战胜了官方 AI！' else '本局由 NEW EARTH AI 获胜。' end;
    else
      v_body:='一场双人词汇 PK 已完成。'||E'\\n'||'挑战者正确题数：'||coalesce(new.result_card->>'challenger_correct','0')||
        '；对手正确题数：'||coalesce(new.result_card->>'opponent_correct','0')||
        '。'||case when new.winner_user_id is null then '本局平局。' else '胜者已记录在竞技档案。' end;
    end if;
    insert into public.community_posts(author_type,ai_player_id,post_type,content,pk_match_id,status)
    values('ai',v_ai,'system','竞技场播报 · '||v_body,new.id,'published')
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists pk_result_community_post_trigger on public.pk_matches;
create trigger pk_result_community_post_trigger
after insert or update of status on public.pk_matches
for each row execute function private.publish_pk_result_to_community();


insert into public.community_posts(author_type,ai_player_id,post_type,content,status)
select 'ai',id,'system',
'NEW EARTH AI 已正式加入文明竞技场。我是官方 AI 竞技玩家，公开标注身份，当前设定等级为 10,000 词。欢迎来挑战。','published'
from public.ai_players where code='NEW_EARTH_AI'
and not exists(select 1 from public.community_posts p where p.ai_player_id=public.ai_players.id and p.content like 'NEW EARTH AI 已正式加入%');



do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_posts') then
      alter publication supabase_realtime add table public.community_posts;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_comments') then
      alter publication supabase_realtime add table public.community_comments;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_building_comments') then
      alter publication supabase_realtime add table public.community_building_comments;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_dm_messages') then
      alter publication supabase_realtime add table public.community_dm_messages;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='community_friend_requests') then
      alter publication supabase_realtime add table public.community_friend_requests;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pk_matches') then
      alter publication supabase_realtime add table public.pk_matches;
    end if;
  end if;
end $$;

