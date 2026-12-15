-- Existing friend PK records are the source of truth for both popups and chat cards.
CREATE OR REPLACE FUNCTION public.create_community_pk_challenge(p_opponent_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    if exists(select 1 from public.community_user_blocks where (user_id=v_user and blocked_user_id=p_opponent_user_id) or (user_id=p_opponent_user_id and blocked_user_id=v_user)) then raise exception '无法向该玩家发起挑战。'; end if;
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
$function$;
CREATE OR REPLACE FUNCTION public.accept_community_pk_challenge(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if exists(select 1 from public.community_user_blocks where (user_id=v_user and blocked_user_id=v_match.challenger_user_id) or (user_id=v_match.challenger_user_id and blocked_user_id=v_user)) then raise exception '该邀请不可用。'; end if;
  if v_match.challenge_type='friend' and not exists(select 1 from public.community_friendships f where f.user_low=least(v_user,v_match.challenger_user_id) and f.user_high=greatest(v_user,v_match.challenger_user_id)) then raise exception '该好友邀请已失效。'; end if;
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
$function$;
create or replace function public.decline_community_pk_challenge(p_match_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Authentication required'; end if;
 update public.pk_matches set status='cancelled' where id=p_match_id and opponent_user_id=u and challenge_type='friend' and status='open';
 if not found then raise exception '邀请已处理或不存在。'; end if;
 return jsonb_build_object('success',true);
end;$$;
create or replace function public.get_friend_pk_inbox()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) from (
 select m.id,m.status,m.created_at,m.started_at,m.completed_at,m.challenger_user_id,m.opponent_user_id,
 d.nickname as other_name,d.explorer_id as other_explorer_id,d.avatar_path as other_avatar,
 d.auth_user_id as other_user_id
 from public.pk_matches m
 join public.community_member_directory d on d.auth_user_id=case when m.challenger_user_id=auth.uid() then m.opponent_user_id else m.challenger_user_id end
 where auth.uid() is not null and m.challenge_type='friend' and auth.uid() in(m.challenger_user_id,m.opponent_user_id)
 and exists(select 1 from public.community_friendships f where f.user_low=least(auth.uid(),d.auth_user_id) and f.user_high=greatest(auth.uid(),d.auth_user_id))
 and not exists(select 1 from public.community_user_blocks where (user_id=auth.uid() and blocked_user_id=d.auth_user_id) or (user_id=d.auth_user_id and blocked_user_id=auth.uid()))
 order by m.created_at desc limit 60
 ) x;
$$;
create or replace function public.get_community_player_profile(p_explorer_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); d public.community_member_directory%rowtype; out_data jsonb;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select * into d from public.community_member_directory where explorer_id=p_explorer_id;
 if not found or exists(select 1 from public.community_user_blocks where (user_id=u and blocked_user_id=d.auth_user_id) or (user_id=d.auth_user_id and blocked_user_id=u)) then raise exception '该档案不可访问。'; end if;
 select jsonb_build_object('explorer_id',d.explorer_id,'nickname',d.nickname,'avatar_path',d.avatar_path,'faction_code',d.faction_code,
 'user_id',d.auth_user_id,'is_self',u=d.auth_user_id,'is_friend',exists(select 1 from public.community_friendships f where f.user_low=least(u,d.auth_user_id) and f.user_high=greatest(u,d.auth_user_id)),
 'vocabulary_estimate',p.vocabulary_estimate,'assessment_completed',p.latest_assessment_at is not null,
 'creation_influence',case when p.base_exists and p.base_integrity>0 then coalesce((select sum(b.influence_points) from public.player_buildings b where b.owner_id=d.auth_user_id and b.is_active and b.review_status='approved'),0) else 0 end,
 'heritage_influence',coalesce((select sum(s.game_influence) from public.heritage_site_registrations r join public.world_heritage_sites s on s.id=r.site_id where r.explorer_id=d.explorer_id and r.status='approved'),0),
 'creations',coalesce((select jsonb_agg(to_jsonb(b)) from (select name,level,influence_points,style from public.player_buildings where owner_id=d.auth_user_id and is_active and review_status='approved' and p.base_exists and p.base_integrity>0 order by influence_points desc limit 20) b),'[]'::jsonb),
 'heritage',coalesce((select jsonb_agg(to_jsonb(h)) from (select s.name_zh,s.name_en,s.game_influence from public.heritage_site_registrations r join public.world_heritage_sites s on s.id=r.site_id where r.explorer_id=d.explorer_id and r.status='approved' order by s.game_influence desc nulls last limit 30) h),'[]'::jsonb))
 into out_data from public.player_progress p where p.auth_user_id=d.auth_user_id;
 if out_data is null then raise exception '该档案暂不可用。'; end if;
 return out_data;
end;$$;
revoke all on function public.decline_community_pk_challenge(uuid),public.get_friend_pk_inbox(),public.get_community_player_profile(text) from public,anon;
grant execute on function public.decline_community_pk_challenge(uuid),public.get_friend_pk_inbox(),public.get_community_player_profile(text) to authenticated;
