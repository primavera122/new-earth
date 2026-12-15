-- Archived prior RPC definitions, NOT an automatic downgrade.
-- Restoring these without reconciling partial rewards is unsafe.

CREATE OR REPLACE FUNCTION public.get_daily_vocabulary_challenge()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_today date:=timezone('utc',now())::date; v_recorded integer; v_rewarded integer; v_words jsonb;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select count(*) into v_recorded from private.player_word_mastery where auth_user_id=v_user and timezone('utc',mastered_at)::date=v_today;
 select count(*) into v_rewarded from private.player_word_mastery where auth_user_id=v_user and rewarded=true and timezone('utc',mastered_at)::date=v_today;
 select coalesce(jsonb_agg(to_jsonb(x)-'random_order' order by x.random_order),'[]'::jsonb) into v_words
 from (
  select b.word_id,b.word,b.meaning_zh,b.options,b.example_en,b.example_zh,b.difficulty,random() as random_order
  from private.vocabulary_word_bank b
  where b.active=true and v_recorded<100
   and not exists(select 1 from private.player_word_mastery m where m.auth_user_id=v_user and m.word_id=b.word_id)
  order by random_order limit 10
 ) x;
 return jsonb_build_object('words',v_words,'daily_recorded_words',v_recorded,'daily_rewarded_words',v_rewarded,
  'daily_remaining',greatest(0,100-v_recorded),'reward_per_word',20,'daily_cap',100);
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_daily_vocabulary_answer(p_word_id text, p_selected_option integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_today date:=timezone('utc',now())::date; v_progress public.player_progress%rowtype;
 v_word private.vocabulary_word_bank%rowtype; v_recorded integer; v_rewarded integer; v_reward integer:=0;
 v_balance bigint; v_existing boolean:=false;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_selected_option is null or p_selected_option<0 or p_selected_option>3 then raise exception 'Invalid option'; end if;
 select * into v_progress from public.player_progress where auth_user_id=v_user for update;
 if not found then raise exception 'Player progress not found'; end if;
 select * into v_word from private.vocabulary_word_bank where word_id=p_word_id and active=true;
 if not found then raise exception 'Word not found'; end if;
 select exists(select 1 from private.player_word_mastery where auth_user_id=v_user and word_id=p_word_id) into v_existing;
 select count(*) into v_recorded from private.player_word_mastery where auth_user_id=v_user and timezone('utc',mastered_at)::date=v_today;
 select count(*) into v_rewarded from private.player_word_mastery where auth_user_id=v_user and rewarded=true and timezone('utc',mastered_at)::date=v_today;
 if v_existing then
  return jsonb_build_object('is_correct',false,'already_mastered',true,'recorded',false,'cap_reached',false,'reward',0,
   'nec_balance',v_progress.nec_balance,'daily_recorded_words',v_recorded,'daily_rewarded_words',v_rewarded,
   'daily_remaining',greatest(0,100-v_recorded),'message','这个词已经掌握过，不会重复记录或发放奖励。');
 end if;
 if p_selected_option<>v_word.correct_option then
  return jsonb_build_object('is_correct',false,'already_mastered',false,'recorded',false,'cap_reached',false,'reward',0,
   'meaning_zh',v_word.meaning_zh,'example_en',v_word.example_en,'example_zh',v_word.example_zh,
   'daily_recorded_words',v_recorded,'daily_rewarded_words',v_rewarded,'daily_remaining',greatest(0,100-v_recorded),
   'message','再试一次，结合例句理解词义。');
 end if;
 if v_recorded>=100 then
  return jsonb_build_object('is_correct',true,'already_mastered',false,'recorded',false,'cap_reached',true,'reward',0,
   'nec_balance',v_progress.nec_balance,'meaning_zh',v_word.meaning_zh,'example_en',v_word.example_en,'example_zh',v_word.example_zh,
   'daily_recorded_words',v_recorded,'daily_rewarded_words',v_rewarded,'daily_remaining',0,
   'message','回答正确，但今日最多记录100个新词；本词未记入今日记录，也未发放奖励。');
 end if;
 v_reward:=20;
 insert into private.player_word_mastery(auth_user_id,word_id,rewarded,reward_amount) values(v_user,p_word_id,true,v_reward);
 update public.player_progress set nec_balance=nec_balance+v_reward,verified_word_families=verified_word_families+1,
  learning_streak=case when last_learning_date=v_today then learning_streak when last_learning_date=v_today-1 then learning_streak+1 else 1 end,
  last_learning_date=v_today,updated_at=now()
 where auth_user_id=v_user returning nec_balance into v_balance;
 insert into private.nec_transactions(auth_user_id,amount,transaction_type,description,metadata)
 values(v_user,v_reward,'daily_word_mastery','首次掌握词汇奖励',jsonb_build_object('word_id',p_word_id,'daily_count',v_recorded+1));
 return jsonb_build_object('is_correct',true,'already_mastered',false,'recorded',true,'cap_reached',false,'reward',v_reward,
  'nec_balance',v_balance,'meaning_zh',v_word.meaning_zh,'example_en',v_word.example_en,'example_zh',v_word.example_zh,
  'daily_recorded_words',v_recorded+1,'daily_rewarded_words',v_rewarded+1,'daily_remaining',greatest(0,99-v_recorded),
  'learning_streak',(select learning_streak from public.player_progress where auth_user_id=v_user),
  'message','首次掌握成功，获得20 NEC。');
end;
$function$;
