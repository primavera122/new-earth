-- Civilization memory: each stage is verified server-side and rewarded once.
alter table private.player_word_mastery add column memory_stage smallint not null default 5 check (memory_stage between 1 and 5);
alter table private.player_word_mastery add column last_review_at timestamptz not null default now();
alter table private.player_word_mastery add column next_review_at timestamptz;
alter table private.player_word_mastery drop constraint player_word_mastery_reward_amount_check;
alter table private.player_word_mastery add constraint player_word_mastery_reward_amount_check check (reward_amount in (0,2,5,9,14,20));
create table private.memory_question_tokens(
 auth_user_id uuid primary key references auth.users(id) on delete cascade,
 challenge_id uuid not null unique default gen_random_uuid(),
 word_id text not null references private.vocabulary_word_bank(word_id),
 stage smallint not null check(stage between 1 and 5),
 option_order integer[] not null,
 expires_at timestamptz not null
);
alter table private.memory_question_tokens enable row level security;
revoke all on private.memory_question_tokens from public,anon,authenticated;

create or replace function private.ne_memory_due(p_user uuid,p_word text,p_stage integer,p_last timestamptz,p_due timestamptz)
returns boolean language sql stable set search_path='' as $$
 select case
  when p_stage>=5 or p_due is null or now()<p_due then false
  when p_stage=1 then timezone('utc',p_last)::date<timezone('utc',now())::date or
    (select count(distinct t.metadata->>'word_id') from private.nec_transactions t
     where t.auth_user_id=p_user and t.transaction_type='memory_stage_reward'
       and t.created_at>p_last and t.metadata->>'word_id'<>p_word)>=3
  else true end;
$$;

create or replace function private.ne_memory_summary(p_user uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'daily_recorded_words',(select count(*) from private.player_word_mastery where auth_user_id=p_user and timezone('utc',mastered_at)::date=timezone('utc',now())::date),
 'daily_remaining',greatest(0,100-(select count(*) from private.player_word_mastery where auth_user_id=p_user and timezone('utc',mastered_at)::date=timezone('utc',now())::date)),
 'daily_nec',coalesce((select sum(amount) from private.nec_transactions where auth_user_id=p_user and transaction_type in ('memory_stage_reward','daily_word_mastery') and amount>0 and timezone('utc',created_at)::date=timezone('utc',now())::date),0),
 'pending_words',(select count(*) from private.player_word_mastery where auth_user_id=p_user and memory_stage<5),
 'memory_counts',coalesce((select jsonb_object_agg(memory_stage,n) from (select memory_stage,count(*) n from private.player_word_mastery where auth_user_id=p_user group by memory_stage) a),'{}'::jsonb),
 'next_review_at',(select min(case when memory_stage=1 then greatest(next_review_at,((timezone('utc',last_review_at)::date+1)::timestamp at time zone 'UTC')) else next_review_at end) from private.player_word_mastery where auth_user_id=p_user and memory_stage<5)
 );
$$;

create or replace function public.get_memory_vocabulary_challenge()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_summary jsonb; v_word private.vocabulary_word_bank%rowtype;
 v_word_id text; v_stage integer; v_order integer[]; v_token uuid; v_options jsonb; v_reward integer;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 perform 1 from public.player_progress where auth_user_id=v_user for update;
 if not found then raise exception 'Player progress not found'; end if;
 v_summary:=private.ne_memory_summary(v_user);
 select b.word_id,coalesce(m.memory_stage,0)+1 into v_word_id,v_stage
 from private.vocabulary_word_bank b left join private.player_word_mastery m on m.word_id=b.word_id and m.auth_user_id=v_user
 where b.active and jsonb_typeof(b.options)='array' and jsonb_array_length(b.options)=4
 and ((m.word_id is null and (v_summary->>'daily_remaining')::integer>0) or
      (m.word_id is not null and private.ne_memory_due(v_user,b.word_id,m.memory_stage,m.last_review_at,m.next_review_at)))
 and (v_summary->>'daily_nec')::bigint+(array[2,3,4,5,6])[coalesce(m.memory_stage,0)+1]<=2000
 order by (m.word_id is null),m.next_review_at nulls last,random() limit 1;
 delete from private.memory_question_tokens where auth_user_id=v_user;
 if v_word_id is null then return v_summary||jsonb_build_object('words','[]'::jsonb,'daily_cap',100,'daily_nec_cap',2000); end if;
 select * into v_word from private.vocabulary_word_bank where word_id=v_word_id;
 v_reward:=(array[2,3,4,5,6])[v_stage];
 v_order:=array(select i from generate_series(0,3) i order by random());
 select jsonb_agg(v_word.options->q.i order by q.ord) into v_options from unnest(v_order) with ordinality q(i,ord);
 insert into private.memory_question_tokens(auth_user_id,word_id,stage,option_order,expires_at)
 values(v_user,v_word_id,v_stage,v_order,now()+interval '30 minutes') returning challenge_id into v_token;
 return v_summary||jsonb_build_object('daily_cap',100,'daily_nec_cap',2000,'words',jsonb_build_array(
 jsonb_build_object('challenge_id',v_token,'stage',v_stage,'reward',v_reward,'kind',case when v_stage=5 then 'typing' else 'choice' end,
 'prompt',case when v_stage=5 then v_word.meaning_zh else v_word.word end,
 'options',case when v_stage=5 then '[]'::jsonb else v_options end)));
end;
$$;

create or replace function public.submit_memory_vocabulary_answer(p_challenge_id uuid,p_selected_option integer,p_typed_answer text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_today date:=timezone('utc',now())::date; v_progress public.player_progress%rowtype;
 v_token private.memory_question_tokens%rowtype; v_word private.vocabulary_word_bank%rowtype; v_memory private.player_word_mastery%rowtype;
 v_stage integer; v_reward integer; v_correct boolean; v_due timestamptz; v_summary jsonb; v_balance bigint;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select * into v_progress from public.player_progress where auth_user_id=v_user for update;
 if not found then raise exception 'Player progress not found'; end if;
 select * into v_token from private.memory_question_tokens where auth_user_id=v_user and challenge_id=p_challenge_id for update;
 if not found then return private.ne_memory_summary(v_user)||jsonb_build_object('expired',true,'reward',0,'message','题目已更新，请重新载入。'); end if;
 delete from private.memory_question_tokens where auth_user_id=v_user;
 if v_token.expires_at<now() then return private.ne_memory_summary(v_user)||jsonb_build_object('expired',true,'reward',0,'message','题目已过期，请重新载入。'); end if;
 select * into v_word from private.vocabulary_word_bank where word_id=v_token.word_id and active;
 if not found then return jsonb_build_object('expired',true,'reward',0,'message','词条已更新。'); end if;
 select * into v_memory from private.player_word_mastery where auth_user_id=v_user and word_id=v_token.word_id;
 v_stage:=coalesce(v_memory.memory_stage,0)+1;
 v_summary:=private.ne_memory_summary(v_user);
 if v_stage<>v_token.stage or v_stage>5 or
  (v_stage=1 and (v_summary->>'daily_remaining')::integer<=0) or
  (v_stage>1 and not coalesce(private.ne_memory_due(v_user,v_token.word_id,v_memory.memory_stage,v_memory.last_review_at,v_memory.next_review_at),false))
 then return v_summary||jsonb_build_object('expired',true,'reward',0,'message','该阶段尚未开放或已经完成。'); end if;
 v_reward:=(array[2,3,4,5,6])[v_stage];
 if (v_summary->>'daily_nec')::bigint+v_reward>2000 then return v_summary||jsonb_build_object('cap_reached',true,'reward',0,'message','今日奖励上限已达到，进度保留。'); end if;
 if v_stage=5 then v_correct:=lower(btrim(coalesce(p_typed_answer,'')))=lower(btrim(v_word.word));
 else v_correct:=coalesce(p_selected_option between 0 and 3 and v_token.option_order[p_selected_option+1]=v_word.correct_option,false); end if;
 if not v_correct then
  if v_stage>1 then update private.player_word_mastery set next_review_at=greatest(next_review_at,now()+interval '10 minutes') where auth_user_id=v_user and word_id=v_token.word_id; end if;
  return private.ne_memory_summary(v_user)||jsonb_build_object('is_correct',false,'recorded',false,'reward',0,'word',v_word.word,'meaning_zh',v_word.meaning_zh,'example_en',v_word.example_en,'example_zh',v_word.example_zh,'message','这次还没有答对。可以先复习词义，已获得的奖励和进度不会减少。');
 end if;
 v_due:=case v_stage when 1 then now() when 2 then ((v_today+1)::timestamp at time zone 'UTC') when 3 then now()+interval '7 days' when 4 then now()+interval '30 days' else null end;
 if v_stage=1 then
  insert into private.player_word_mastery(auth_user_id,word_id,rewarded,reward_amount,memory_stage,last_review_at,next_review_at)
  values(v_user,v_token.word_id,false,v_reward,1,now(),v_due);
 else
  update private.player_word_mastery set memory_stage=v_stage,rewarded=(v_stage=5),reward_amount=reward_amount+v_reward,last_review_at=now(),next_review_at=v_due
  where auth_user_id=v_user and word_id=v_token.word_id;
 end if;
 update public.player_progress set nec_balance=nec_balance+v_reward,verified_word_families=verified_word_families+case when v_stage=5 then 1 else 0 end,
 learning_streak=case when last_learning_date=v_today then learning_streak when last_learning_date=v_today-1 then learning_streak+1 else 1 end,last_learning_date=v_today,updated_at=now()
 where auth_user_id=v_user returning nec_balance into v_balance;
 insert into private.nec_transactions(auth_user_id,amount,transaction_type,description,metadata)
 values(v_user,v_reward,'memory_stage_reward','文明记忆阶段奖励',jsonb_build_object('word_id',v_token.word_id,'stage',v_stage,'challenge_id',v_token.challenge_id));
 return private.ne_memory_summary(v_user)||jsonb_build_object('is_correct',true,'recorded',true,'stage',v_stage,'reward',v_reward,
 'cumulative_reward',(array[2,5,9,14,20])[v_stage],'nec_balance',v_balance,'word',v_word.word,'meaning_zh',v_word.meaning_zh,'example_en',v_word.example_en,'example_zh',v_word.example_zh,'message','记忆阶段已验证，获得 '||v_reward||' NEC。');
end;
$$;
-- Older clients cannot bypass the staged reward rules.
create or replace function public.get_daily_vocabulary_challenge() returns jsonb language plpgsql security definer set search_path='' as $$
begin raise exception '文明记忆系统已更新，请刷新网页后重新进入学习中心。'; end; $$;
create or replace function public.submit_daily_vocabulary_answer(p_word_id text,p_selected_option integer) returns jsonb language plpgsql security definer set search_path='' as $$
begin raise exception '文明记忆系统已更新，请刷新网页后重新进入学习中心。'; end; $$;
revoke all on function private.ne_memory_due(uuid,text,integer,timestamptz,timestamptz),private.ne_memory_summary(uuid) from public,anon,authenticated;
revoke all on function public.get_memory_vocabulary_challenge(),public.submit_memory_vocabulary_answer(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.get_memory_vocabulary_challenge(),public.submit_memory_vocabulary_answer(uuid,integer,text) to authenticated;
