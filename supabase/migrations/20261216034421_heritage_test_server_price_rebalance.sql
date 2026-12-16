-- User-approved test-server prices: 20% of the previous base prices.
CREATE OR REPLACE FUNCTION public.get_heritage_registration_quote(p_site_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); s public.world_heritage_sites%rowtype; p public.player_progress%rowtype;
 explorer text; r public.heritage_site_registrations%rowtype; n integer; cost bigint; reason text;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select e.explorer_id into explorer from public.explorer_profiles e join public.explorer_directory d on d.explorer_id=e.explorer_id where e.auth_user_id=u;
 select * into p from public.player_progress where auth_user_id=u;
 select * into s from public.world_heritage_sites where id=p_site_id and status='published';
 if not found then raise exception '遗产未发布或不存在。'; end if;
 select * into r from public.heritage_site_registrations where site_id=p_site_id and status in ('pending_review','approved') limit 1;
 select count(*) into n from public.heritage_site_registrations where explorer_id=explorer and status='approved';
 if s.game_tier between 1 and 4 and s.game_influence=(case s.game_tier when 1 then 10000 when 2 then 9000 when 3 then 7000 when 4 then 5000 end) then
  cost:=ceil(s.game_influence::numeric*2*power(1.25::numeric,n))::bigint;
 end if;
 reason:=case when r.id is not null then '该遗产已被登记或正在审核。'
 when cost is null then '该遗产尚未完成分级。'
 when explorer is null or p.auth_user_id is null then '请先完成探索者身份创建。'
 when p.latest_assessment_at is null or p.vocabulary_estimate<8000 then '需要完成词汇评估，且达到8,000词。'
 when p.nec_balance<cost then 'NEC余额不足。' else null end;
 return jsonb_build_object('site_id',s.id,'tier',s.game_tier,'influence',s.game_influence,
 'base_cost',s.game_influence::bigint*2,'cost',cost,'owned_count',n,'balance',p.nec_balance,
 'vocabulary_estimate',p.vocabulary_estimate,'can_purchase',reason is null,'reason',reason,
 'registration',case when r.id is null then null else jsonb_build_object('site_id',r.site_id,'explorer_id',r.explorer_id,'status',r.status) end);
end;$function$;
