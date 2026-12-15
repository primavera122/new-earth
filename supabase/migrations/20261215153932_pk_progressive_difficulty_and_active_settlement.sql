CREATE OR REPLACE FUNCTION private.pk_fill_questions(p_match_id uuid, p_level integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_count integer;
begin
  delete from private.pk_match_questions where match_id=p_match_id;
  with levels as (
    select vocab_level, row_number() over(order by vocab_level)::integer as level_no,
      count(*) over()::integer as level_count
    from (select distinct vocab_level from private.pk_question_bank where active and vocab_level<=p_level) q
  ), ranked as (
    select q.*, l.level_no,l.level_count,
      row_number() over(partition by q.vocab_level,q.question_type order by random()) as type_order
    from private.pk_question_bank q join levels l using(vocab_level) where q.active
  ), chosen as (
    select * from ranked where
      (question_type='meaning' and type_order <= 12/level_count + case when level_no>level_count-(12%level_count) then 1 else 0 end)
      or (question_type='reading' and type_order <= 8/level_count + case when level_no>level_count-(8%level_count) then 1 else 0 end)
  ), ordered as (
    select row_number() over(order by vocab_level,type_order,random())::smallint as n,* from chosen
  )
  insert into private.pk_match_questions(match_id,question_no,question_type,vocab_level,prompt,options,correct_option)
  select p_match_id,n,question_type,vocab_level,prompt,options,correct_option from ordered;
  get diagnostics v_count=row_count;
  if v_count<>20 then raise exception 'Insufficient question bank for a fair match'; end if;
  return v_count;
end;
$function$;

CREATE OR REPLACE FUNCTION public.finish_ai_pk_match(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if v_match.status <> 'in_progress' or v_match.started_at is null then raise exception 'Match is not active'; end if;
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
$function$;
