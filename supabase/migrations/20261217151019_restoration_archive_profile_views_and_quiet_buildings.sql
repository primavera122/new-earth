create table if not exists private.ne_profile_view_counts (
 target_id uuid not null references auth.users(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 last_counted_at timestamptz not null default now(),
 visit_count bigint not null default 1 check (visit_count>0),
 primary key(target_id,viewer_id),check(target_id<>viewer_id)
);
alter table private.ne_profile_view_counts enable row level security;
revoke all on private.ne_profile_view_counts from public,anon,authenticated;
create or replace function public.record_community_profile_view(p_explorer_id text)
returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); target uuid; total bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 perform public.get_community_player_profile(p_explorer_id);
 select auth_user_id into target from public.community_member_directory where explorer_id=p_explorer_id;
 if target is null then raise exception 'Profile unavailable'; end if;
 if target<>u then
 insert into private.ne_profile_view_counts(target_id,viewer_id) values(target,u)
 on conflict(target_id,viewer_id) do update set last_counted_at=now(),visit_count=private.ne_profile_view_counts.visit_count+1
 where private.ne_profile_view_counts.last_counted_at<=now()-interval '24 hours';
 end if;
 select coalesce(sum(visit_count),0) into total from private.ne_profile_view_counts where target_id=target;
 return total;
end;$$;
revoke all on function public.record_community_profile_view(text) from public,anon;
grant execute on function public.record_community_profile_view(text) to authenticated;
create or replace function private.player_building_approval_event_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.check_player_world_milestones(new.owner_id);
 return new;
end;$$;
create or replace function private.ne_building_completion_insert()
returns trigger language plpgsql security definer set search_path='' as $$
begin return new; end;$$;
