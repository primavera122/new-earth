-- Server-side vocabulary sessions. The public invoker has no table privileges.
create schema ne_assessment;
revoke all on schema ne_assessment from public, anon, authenticated;
grant usage on schema ne_assessment to authenticated;
create table ne_assessment.sessions (
 id uuid primary key default gen_random_uuid(),
 uid uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(), closed_at timestamptz,
 pool int not null, decks jsonb not null,
 asked int not null default 0 check(asked between 0 and 120),
 hits int not null default 0, skipped int not null default 0,
 attempt int[] not null default '{0,0,0,0}', correct int[] not null default '{0,0,0,0}',
 wrong int[] not null default '{0,0,0,0}',
 band int, item uuid, prompt text, choices jsonb, answer int,
 estimate int, base_hits int, reward int, subsidy int, base_session bigint,
 check(hits+skipped<=asked), check(estimate between 0 and pool)
);
create unique index one_current_scan on ne_assessment.sessions(uid) where closed_at is null;
create index scan_history on ne_assessment.sessions(uid,created_at desc);
alter table ne_assessment.sessions enable row level security;
revoke all on ne_assessment.sessions from public,anon,authenticated;

create function ne_assessment.scan(p_action text,p_id uuid,p_item uuid,p_choice integer)
returns jsonb language plpgsql security definer set search_path='' as $scan$
declare
 u uuid:=auth.uid(); today date:=timezone('utc',now())::date;
 r ne_assessment.sessions%rowtype; prog public.player_progress%rowtype;
 i int; j int; n int; v float8; total float8:=0; seen int:=0;
 best float8:=-1; score int; payment int; w private.vocabulary_word_bank%rowtype;
 response jsonb; legacy boolean;
begin
 if u is null or p_action is null or p_action not in ('open','new','answer','more','finish') then raise exception 'Invalid assessment request'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text, 62063));
 select * into r from ne_assessment.sessions where uid=u order by created_at desc, id desc limit 1 for update;
 if p_action<>'open' and (p_id is null or r.id is distinct from p_id) then raise exception 'Session changed';end if;
 if (p_action='open' and r.id is null) or (p_action='new' and r.closed_at is not null) then
   -- Four equal-size strata. Unranked items are spread through the pool.
   with ranked as (
    select b.word_id, ntile(4) over(order by coalesce(m.frequency_rank,1+floor(random()*25000)::int), b.word_id) as band
    from private.vocabulary_word_bank b left join private.ne_vocab_lexical_metadata m using(word_id)
    where b.active and jsonb_array_length(b.options)=4
   ), bands as (
    select band,count(*) as size,(array_agg(word_id order by random()))[1:90] as deck from ranked group by band
   )
   select sum(size)::int,jsonb_agg(deck order by band) into r.pool,r.decks from bands;
   if coalesce(r.pool,0)<360 then raise exception 'Insufficient assessment pool';end if;
   insert into ne_assessment.sessions(uid,pool,decks) values(u,r.pool,r.decks) returning * into r;
 end if;
 if r.closed_at is null then
  if p_action='finish' then
   if r.asked<40 then raise exception 'Complete 40 questions first';end if;
   r.item:=null; r.closed_at:=clock_timestamp();
  elsif p_action='answer' then
   if r.item is null or p_item is distinct from r.item or p_choice is null or p_choice not between -1 and 3 then raise exception 'Invalid or stale answer';end if;
   i:=r.band; r.asked:=r.asked+1; r.attempt[i]:=r.attempt[i]+1;
   if p_choice=-1 then r.skipped:=r.skipped+1;
   elsif p_choice=r.answer then r.correct[i]:=r.correct[i]+1; r.hits:=r.hits+1;
   else r.wrong[i]:=r.wrong[i]+1;end if;
   r.item:=null;
   -- A random pick earns zero in expectation. Unknown counts as zero.
   for j in 1..4 loop
    if r.attempt[j]>0 then
     total:=total+(r.correct[j]-r.wrong[j]/3.0)/r.attempt[j];seen:=seen+1;
    end if;
   end loop;
   r.estimate:=least(r.pool,greatest(0,round(total*r.pool/seen/10)::int*10));
   if r.hits=r.asked then r.estimate:=r.pool;end if;
   if r.asked=40 then
    select * into strict prog from public.player_progress where auth_user_id=u for update;
    r.base_hits:=r.hits; score:=r.hits*200;
    r.reward:=case when prog.initial_vocab_reward_claimed then 0 else
     (array[500,1500,2500,4000,6000,9000,12000,16000,20000])[1+score/1000] end;
    r.subsidy:=case when prog.base_subsidy_claimed then 0 else 500 end;
    payment:=r.reward+r.subsidy;
    insert into public.learning_sessions(auth_user_id,session_type,correct_answers,total_questions,nec_awarded,session_date)
    values(u,'vocabulary',r.hits,40,payment,today) returning id into r.base_session;
    update public.player_progress set nec_balance=nec_balance+payment,vocabulary_estimate=score,
     latest_vocab_correct_answers=r.hits,latest_assessment_at=now(),initial_vocab_reward_claimed=true,base_subsidy_claimed=true,
     learning_streak=case when last_learning_date=today then learning_streak when last_learning_date=today-1 then learning_streak+1 else 1 end,
     last_learning_date=today,updated_at=now() where auth_user_id=u;
    if r.reward>0 then
     insert into private.nec_transactions(auth_user_id,amount,transaction_type,reference_id,description,metadata)
      values(u,r.reward,'initial_assessment_reward',r.id,'首次词汇评估奖励',jsonb_build_object('vocabulary_estimate',score,'correct_answers',r.hits));
    end if;
    if r.subsidy>0 then
     insert into private.nec_transactions(auth_user_id,amount,transaction_type,reference_id,description,metadata)
      values(u,r.subsidy,'base_startup_subsidy',r.id,'一次性基地启动补助','{}'::jsonb);
    end if;
   end if;
   if r.asked=120 then r.closed_at:=clock_timestamp();end if;
  end if;
  if r.closed_at is null and r.item is null and (r.asked<40 or mod(r.asked,20)<>0 or p_action='more') then
   -- Balance the base; allocate extra items by expected reduction in sampling variance.
   for j in 1..4 loop
    n:=r.attempt[j];
    v:=(r.correct[j]+1.0)/(n+2.0);
    v:=case when r.asked<40 then 41-n+random() else v*(1-v)/((n+1)*(n+2))+random()*1e-10 end;
    if v>best then best:=v;r.band:=j;end if;
   end loop;
   i:=r.band;
   select * into strict w from private.vocabulary_word_bank
    where word_id=(r.decks->(i-1)->>r.attempt[i]) and active;
   select jsonb_agg(val order by k), max(k) filter(where idx=w.correct_option) into r.choices,r.answer
    from (select x.val,x.ord-1 as idx,(row_number() over(order by random())-1)::int as k
          from jsonb_array_elements(w.options) with ordinality as x(val,ord)) shuffled;
   r.prompt:=w.word; r.item:=gen_random_uuid();
  end if;
  update ne_assessment.sessions set closed_at=r.closed_at,asked=r.asked,hits=r.hits,skipped=r.skipped,
   attempt=r.attempt,correct=r.correct,wrong=r.wrong,band=r.band,item=r.item,prompt=r.prompt,choices=r.choices,
   answer=r.answer,estimate=r.estimate,base_hits=r.base_hits,reward=r.reward,subsidy=r.subsidy,base_session=r.base_session
   where id=r.id and uid=u;
 end if;
 select exists(select 1 from private.vocabulary_quiz_runs where auth_user_id=u and completed_at is null) into legacy;
 response:=jsonb_build_object('id',r.id,'asked',r.asked,'hits',r.hits,'skipped',r.skipped,
  'pool',r.pool,'estimate',r.estimate,'base_hits',r.base_hits,'reward',r.reward,'subsidy',r.subsidy,
  'finished',r.closed_at is not null,'item',r.item,'legacy',legacy);
 if r.item is not null then response:=response||jsonb_build_object('word',r.prompt,'options',r.choices);end if;
 return response;
end
$scan$;
revoke all on function ne_assessment.scan(text,uuid,uuid,int) from public,anon,authenticated;
grant execute on function ne_assessment.scan(text,uuid,uuid,int) to authenticated;
create function public.ne_vocabulary_scan(p_action text,p_id uuid default null,p_item uuid default null,p_choice integer default null)
returns jsonb language sql security invoker set search_path='' as $fn$
 select ne_assessment.scan(p_action,p_id,p_item,p_choice);
$fn$;
revoke all on function public.ne_vocabulary_scan(text,uuid,uuid,int) from public,anon,authenticated;
grant execute on function public.ne_vocabulary_scan(text,uuid,uuid,int) to authenticated;
