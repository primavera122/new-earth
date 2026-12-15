insert into public.ai_players(code,display_name,tagline,description,vocabulary_level,is_official,is_active) values
('PATHFINDER','PATHFINDER · 先驱','官方 AI · 2,000 模拟级','入门竞技模拟器',2000,true,true),
('SENTINEL','SENTINEL · 守望者','官方 AI · 5,000 模拟级','进阶竞技模拟器',5000,true,true),
('ARCHITECT','ARCHITECT · 构筑者','官方 AI · 8,000 模拟级','高阶竞技模拟器',8000,true,true)
on conflict(code) do nothing;
CREATE OR REPLACE FUNCTION public.get_pk_match_questions(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id
    and (challenger_user_id=v_user or opponent_user_id=v_user);
  if not found then raise exception 'Match not found'; end if;
  return jsonb_build_object('match_id',p_match_id,'ai_name',(select display_name from public.ai_players where id=v_match.opponent_ai_id),'max_vocab_level',v_match.max_vocab_level,
    'time_limit_seconds',v_match.time_limit_seconds,'started_at',v_match.started_at,
    'answered_count',(select count(*) from private.pk_match_answers a where a.match_id=p_match_id and a.user_id=v_user),
    'questions',(select jsonb_agg(jsonb_build_object('question_no',q.question_no,'question_type',q.question_type,
      'vocab_level',q.vocab_level,'prompt',q.prompt,'options',q.options) order by q.question_no)
      from private.pk_match_questions q where q.match_id=p_match_id));
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_ai_pk_match(p_ai_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid:=auth.uid();
  v_ai uuid; v_ai_level integer; v_ai_name text; v_accuracy numeric; v_delay integer;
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
  select id,vocabulary_level,display_name into v_ai,v_ai_level,v_ai_name from public.ai_players where code=p_ai_code and is_active=true and is_official=true;
  if v_ai is null then raise exception 'Official AI player is unavailable'; end if;
  select least(10000,greatest(2000,coalesce(vocabulary_estimate,0),v_ai_level))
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
    v_accuracy:=greatest(0.28,least(0.96,case v_ai_level when 2000 then 0.68 when 5000 then 0.78 when 8000 then 0.86 else 0.90 end - greatest(0,q.vocab_level-v_ai_level)*0.00006));
    if random()<v_accuracy then
      v_ai_choice:=q.correct_option;
    else
      v_ai_choice:=floor(random()*3)::integer;
      if v_ai_choice>=q.correct_option then v_ai_choice:=v_ai_choice+1; end if;
    end if;
    v_delay:=case v_ai_level when 2000 then 3500 when 5000 then 2400 when 8000 then 1600 else 900 end;
    v_ai_elapsed:=v_ai_elapsed+v_delay+floor(random()*1500)::integer;
    insert into private.pk_match_answers(match_id,ai_player_id,question_no,selected_option,is_correct,elapsed_ms)
    values(v_match.id,v_ai,q.question_no,v_ai_choice,v_ai_choice=q.correct_option,v_ai_elapsed);
  end loop;
  return jsonb_build_object('match_id',v_match.id,'status',v_match.status,'max_vocab_level',v_level,
    'question_count',20,'time_limit_seconds',150,'ai_name',v_ai_name);
end;
$function$;

CREATE OR REPLACE FUNCTION public.finish_ai_pk_match(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid:=auth.uid(); v_match public.pk_matches%rowtype; v_ai uuid; v_ai_name text;
  v_human_correct integer; v_ai_correct integer; v_human_elapsed integer; v_ai_elapsed integer;
  v_human_score integer; v_ai_score integer; v_won boolean; v_reward integer:=0; v_balance bigint;
  v_total integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_match from public.pk_matches where id=p_match_id and challenger_user_id=v_user for update;
  if not found or v_match.challenge_type<>'ai' then raise exception 'AI match not found'; end if;
  if v_match.status='completed' then return v_match.result_card; end if;
  if v_match.status <> 'in_progress' or v_match.started_at is null then raise exception 'Match is not active'; end if;
  select count(*),count(*) filter(where is_correct),
    coalesce(max(elapsed_ms),150000)
    into v_total,v_human_correct,v_human_elapsed
    from private.pk_match_answers where match_id=p_match_id and user_id=v_user;
  if v_total<20 and now()<v_match.started_at+make_interval(secs=>v_match.time_limit_seconds) then
    raise exception '尚未完成20题，或比赛时间尚未结束。';
  end if;
  v_ai:=v_match.opponent_ai_id;
  select display_name into v_ai_name from public.ai_players where id=v_ai;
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
      jsonb_build_object('opponent',v_ai_name,'human_score',v_human_score,'ai_score',v_ai_score));
  else
    select nec_balance into v_balance from public.player_progress where auth_user_id=v_user;
  end if;
  update public.pk_matches set status='completed',completed_at=now(),
    challenger_score=v_human_score,opponent_score=v_ai_score,
    result_card=jsonb_build_object('match_id',p_match_id,'opponent',v_ai_name,
      'human_correct',v_human_correct,'ai_correct',v_ai_correct,'human_score',v_human_score,
      'ai_score',v_ai_score,'human_elapsed_ms',v_human_elapsed,'ai_elapsed_ms',v_ai_elapsed,
      'max_vocab_level',v_match.max_vocab_level,'nec_reward',v_reward,'nec_balance',v_balance,
      'winner',case when v_won then 'player' else v_ai_name end)
  where id=p_match_id returning * into v_match;
  return v_match.result_card;
end;
$function$;
revoke all on function public.create_ai_pk_match(text) from public,anon;
grant execute on function public.create_ai_pk_match(text) to authenticated;
