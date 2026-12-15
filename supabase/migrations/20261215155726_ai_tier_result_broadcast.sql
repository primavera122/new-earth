CREATE OR REPLACE FUNCTION private.publish_pk_result_to_community()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_ai uuid; v_winner text; v_body text; v_ai_name text;
begin
  if tg_op='UPDATE' and new.status='completed' and old.status is distinct from 'completed' then
    select id into v_ai from public.ai_players where code='NEW_EARTH_AI';
    v_winner:=coalesce(new.result_card->>'winner','');
    if new.challenge_type='ai' then
      v_ai:=new.opponent_ai_id;
      select display_name into v_ai_name from public.ai_players where id=v_ai;
      v_ai_name:=coalesce(v_ai_name,'官方 AI');
      v_body:=v_ai_name||' 竞技赛已完成。'||E'\\n'||'玩家正确题数：'||coalesce(new.result_card->>'human_correct','0')||
        '；AI正确题数：'||coalesce(new.result_card->>'ai_correct','0')||
        '。'||case when v_winner='player' then '探索者战胜了官方 AI！' else '本局由 '||v_ai_name||' 获胜。' end;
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
$function$;
