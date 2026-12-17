-- Presentation/achievement events only; the ranking and economy functions remain unchanged.
alter table public.world_events drop constraint world_events_event_type_check;
alter table public.world_events add constraint world_events_event_type_check check(event_type in ('vocabulary_milestone','influence_milestone','heritage_approved','building_approved','pk_result','leader_changed','world_first_vocabulary'));
create table private.ne_honor_leader_state (
 singleton boolean primary key default true check(singleton), explorer_id text, updated_at timestamptz not null default now()
);
alter table private.ne_honor_leader_state enable row level security;
revoke all on private.ne_honor_leader_state from public,anon,authenticated;
insert into private.ne_honor_leader_state(singleton,explorer_id)
values(true,case when coalesce((public.get_global_rankings()->'personal_total'->0->>'total_influence')::numeric,0)>0 then public.get_global_rankings()->'personal_total'->0->>'explorer_id' end);
create table private.ne_friend_vocab_events(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 estimate integer not null, previous_estimate integer not null, assessed_at timestamptz not null,
 created_at timestamptz not null default now(), unique(user_id,assessed_at)
);
alter table private.ne_friend_vocab_events enable row level security;
revoke all on private.ne_friend_vocab_events from public,anon,authenticated;
create index ne_friend_vocab_events_recent on private.ne_friend_vocab_events(user_id,created_at desc);
create function public.get_friend_vocab_broadcasts()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb) from (
 select e.id,'vocabulary_progress'::text event_type,'词汇进步'::text title,
 '探索者「'||coalesce(d.nickname,'探索者')||'」的测评词汇量提升至 '||to_char(e.estimate,'FM999,999,999')||' 词。' as body,
 d.explorer_id related_explorer_id,e.created_at,e.created_at started_at,e.created_at+interval '24 hours' ends_at,e.estimate threshold_value
 from private.ne_friend_vocab_events e join public.explorer_profiles d on d.auth_user_id=e.user_id
 where auth.uid() is not null and e.created_at>now()-interval '7 days'
 and (e.user_id=auth.uid() or exists(select 1 from public.community_friendships f where f.user_low=least(auth.uid(),e.user_id) and f.user_high=greatest(auth.uid(),e.user_id)))
 and not exists(select 1 from public.community_user_blocks b where (b.user_id=auth.uid() and b.blocked_user_id=e.user_id) or (b.blocked_user_id=auth.uid() and b.user_id=e.user_id))
 order by e.created_at desc limit 12
 ) t;
$$;
revoke all on function public.get_friend_vocab_broadcasts() from public,anon;
grant execute on function public.get_friend_vocab_broadcasts() to authenticated;

create function private.ne_friend_vocab_progress_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.latest_assessment_at is not null and new.latest_assessment_at is not null
 and new.latest_assessment_at is distinct from old.latest_assessment_at
 and new.vocabulary_estimate>old.vocabulary_estimate
 and not (new.vocabulary_estimate>=10000 and floor(new.vocabulary_estimate/1000.0)>floor(old.vocabulary_estimate/1000.0))
 then
 insert into private.ne_friend_vocab_events(user_id,estimate,previous_estimate,assessed_at)
 values(new.auth_user_id,new.vocabulary_estimate,old.vocabulary_estimate,new.latest_assessment_at)
 on conflict(user_id,assessed_at) do nothing;
 end if;
 return new;
exception when others then raise warning 'Friend broadcast skipped: %',sqlerrm;return new;
end;$$;
revoke all on function private.ne_friend_vocab_progress_trigger() from public,anon,authenticated;
create trigger ne_friend_vocab_progress after update of vocabulary_estimate,latest_assessment_at on public.player_progress for each row execute function private.ne_friend_vocab_progress_trigger();

create function private.ne_refresh_honor_leader()
returns void language plpgsql security definer set search_path='' as $$
declare leader jsonb; previous text; next_id text; u uuid;
begin
 -- Do not wait on a global lock while holding gameplay row locks.
 if not pg_try_advisory_xact_lock(69031721) then return; end if;
 leader:=public.get_global_rankings()->'personal_total'->0;
 next_id:=case when coalesce((leader->>'total_influence')::numeric,0)>0 then leader->>'explorer_id' end;
 select explorer_id into previous from private.ne_honor_leader_state where singleton;
 if next_id is not distinct from previous then return; end if;
 update private.ne_honor_leader_state set explorer_id=next_id,updated_at=now() where singleton;
 if next_id is null then return;end if;
 select auth_user_id into u from public.explorer_profiles where explorer_id=next_id;
 perform private.publish_world_event('leader-change:'||gen_random_uuid()::text,'leader_changed',
 '全球个人影响力榜易主','探索者「'||coalesce(leader->>'nickname','探索者')||'」登顶全球个人影响力排行榜。',
 u,next_id,null,24,jsonb_build_object('total_influence',leader->'total_influence','previous_explorer_id',previous));
end;$$;
revoke all on function private.ne_refresh_honor_leader() from public,anon,authenticated;
create function private.ne_honor_leader_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.ne_refresh_honor_leader();
 return null;
exception when others then raise warning 'Honor broadcast skipped: %',sqlerrm;return null;
end;$$;
revoke all on function private.ne_honor_leader_trigger() from public,anon,authenticated;
create trigger ne_honor_leader_progress after update of vocabulary_estimate,base_exists,base_integrity on public.player_progress for each statement execute function private.ne_honor_leader_trigger();
create trigger ne_honor_leader_buildings after insert or delete or update of influence_points,is_active,review_status on public.player_buildings for each statement execute function private.ne_honor_leader_trigger();
create trigger ne_honor_leader_heritage after insert or delete or update of status on public.heritage_site_registrations for each statement execute function private.ne_honor_leader_trigger();

create function private.ne_first_vocab_world_event()
returns trigger language plpgsql security definer set search_path='' as $$
declare nick text;
begin
 if new.event_type='vocabulary_milestone' and new.threshold_value=20000 then
  select nickname into nick from public.explorer_profiles where auth_user_id=new.related_user_id;
  perform private.publish_world_event('world-first-vocab:20000','world_first_vocabulary','NEW EARTH 历史性时刻',
   '探索者「'||coalesce(nick,'探索者')||'」成为首位获得 20,000 词突破播报的玩家。',
   new.related_user_id,new.related_explorer_id,20000,24,jsonb_build_object('source_event_id',new.id));
 end if;
 return new;
exception when others then raise warning 'First achievement broadcast skipped: %',sqlerrm;return new;
end;$$;
revoke all on function private.ne_first_vocab_world_event() from public,anon,authenticated;
create trigger ne_first_vocab_world_event after insert on public.world_events for each row execute function private.ne_first_vocab_world_event();

-- Existing approval trigger handles UPDATE. Only add immediate approved INSERT.
create function private.ne_building_completion_insert()
returns trigger language plpgsql security definer set search_path='' as $$
declare nick text;
begin
 if new.review_status='approved' and new.is_active then
 select nickname into nick from public.explorer_profiles where auth_user_id=new.owner_id;
 perform private.publish_world_event('building-approved:'||new.id::text,'building_approved','个人建筑落成',
  '探索者「'||coalesce(nick,'探索者')||'」完成个人造物「'||new.name||'」的建造。',
  new.owner_id,new.explorer_id,null,24,jsonb_build_object('building_id',new.id,'building_name',new.name));
 end if;
 return new;
exception when others then raise warning 'Building broadcast skipped: %',sqlerrm;return new;
end;$$;
revoke all on function private.ne_building_completion_insert() from public,anon,authenticated;
create trigger ne_building_completion_insert after insert on public.player_buildings for each row execute function private.ne_building_completion_insert();
