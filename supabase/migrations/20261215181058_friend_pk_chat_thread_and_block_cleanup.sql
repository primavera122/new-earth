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
  if v_type='friend' then
    insert into public.community_dm_threads(user_low,user_high) values(least(v_user,p_opponent_user_id),greatest(v_user,p_opponent_user_id)) on conflict(user_low,user_high) do nothing;
  end if;
  insert into public.pk_matches(challenger_user_id,opponent_user_id,challenge_type,status,max_vocab_level)
  values(v_user,p_opponent_user_id,v_type,'open',2000) returning * into v_match;
  return jsonb_build_object('match_id',v_match.id,'status','open','challenge_type',v_type);
end;
$function$;

create or replace function private.close_unavailable_friend_pk_invites()
returns trigger language plpgsql security definer set search_path='' as $$
declare a uuid; b uuid;
begin
 if tg_table_name='community_user_blocks' then a:=new.user_id;b:=new.blocked_user_id;
 else a:=old.user_low;b:=old.user_high; end if;
 update public.pk_matches set status='cancelled' where challenge_type='friend' and status='open'
 and ((challenger_user_id=a and opponent_user_id=b) or (challenger_user_id=b and opponent_user_id=a));
 return null;
end;$$;
revoke all on function private.close_unavailable_friend_pk_invites() from public,anon,authenticated;
create trigger close_friend_pk_on_block after insert on public.community_user_blocks for each row execute function private.close_unavailable_friend_pk_invites();
create trigger close_friend_pk_on_unfriend after delete on public.community_friendships for each row execute function private.close_unavailable_friend_pk_invites();
