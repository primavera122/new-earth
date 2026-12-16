-- V1 game balance: 25 sites per tier; game classification, not UNESCO ratings.
do $$
begin
 if (select count(*) from public.world_heritage_sites where status='published')<>100 then raise exception 'Unexpected published catalog size'; end if;
 if exists(select 1 from public.world_heritage_sites where status='published' and (game_tier is not null or game_influence is not null)) then raise exception 'Existing tier data requires review'; end if;
 if (select count(*) from public.world_heritage_sites where status='published' and unesco_id in (86,156,403,509,39,274,307,28,75,483,438,439,252,668,326,91,286,394,404,83,154,166,447,147,421,18,364,119,173,179,1,64,308,303,715,148,688,592,672,114,373,80,292,314,426,181,551,630,917,1503,15,116,916,1007,1336,27,78,145,304,412,121,241,479,603,1588,81,95,488,540,616,186,877,1094,1131,1386))<>75 then raise exception 'Catalog IDs changed'; end if;
end;$$;
update public.world_heritage_sites set game_tier=case
 when unesco_id in (86,156,403,509,39,274,307,28,75,483,438,439,252,668,326,91,286,394,404,83,154,166,447,147,421) then 1
 when unesco_id in (18,364,119,173,179,1,64,308,303,715,148,688,592,672,114,373,80,292,314,426,181,551,630,917,1503) then 2
 when unesco_id in (15,116,916,1007,1336,27,78,145,304,412,121,241,479,603,1588,81,95,488,540,616,186,877,1094,1131,1386) then 3 else 4 end
where status='published';
update public.world_heritage_sites set game_influence=case game_tier when 1 then 10000 when 2 then 9000 when 3 then 7000 when 4 then 5000 end
where status='published';

create or replace function public.get_heritage_registration_quote(p_site_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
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
  cost:=ceil(s.game_influence::numeric*10*power(1.25::numeric,n))::bigint;
 end if;
 reason:=case when r.id is not null then '该遗产已被登记或正在审核。'
 when cost is null then '该遗产尚未完成分级。'
 when explorer is null or p.auth_user_id is null then '请先完成探索者身份创建。'
 when p.latest_assessment_at is null or p.vocabulary_estimate<8000 then '需要完成词汇评估，且达到8,000词。'
 when p.nec_balance<cost then 'NEC余额不足。' else null end;
 return jsonb_build_object('site_id',s.id,'tier',s.game_tier,'influence',s.game_influence,
 'base_cost',s.game_influence::bigint*10,'cost',cost,'owned_count',n,'balance',p.nec_balance,
 'vocabulary_estimate',p.vocabulary_estimate,'can_purchase',reason is null,'reason',reason,
 'registration',case when r.id is null then null else jsonb_build_object('site_id',r.site_id,'explorer_id',r.explorer_id,'status',r.status) end);
end;$$;

create or replace function public.purchase_heritage_registration(p_site_id uuid,p_expected_cost bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); explorer text; q jsonb; cost bigint; balance bigint; r public.heritage_site_registrations%rowtype;
begin
 if u is null then raise exception 'Authentication required'; end if;
 perform 1 from public.player_progress where auth_user_id=u for update;
 if not found then raise exception '请先初始化玩家账户。'; end if;
 perform 1 from public.world_heritage_sites where id=p_site_id and status='published' for update;
 if not found then raise exception '遗产未发布或不存在。'; end if;
 select explorer_id into explorer from public.explorer_profiles where auth_user_id=u;
 q:=public.get_heritage_registration_quote(p_site_id);
 if not coalesce((q->>'can_purchase')::boolean,false) then raise exception '%',coalesce(q->>'reason','当前无法登记。'); end if;
 cost:=(q->>'cost')::bigint;
 if p_expected_cost is null or p_expected_cost<>cost then raise exception '报价已变化，请重新查看价格。'; end if;
 update public.player_progress set nec_balance=nec_balance-cost,updated_at=now() where auth_user_id=u and nec_balance>=cost returning nec_balance into balance;
 if not found then raise exception 'NEC余额不足。'; end if;
 insert into public.heritage_site_registrations(site_id,explorer_id,status,reviewed_at) values(p_site_id,explorer,'approved',now()) returning * into r;
 insert into private.nec_transactions(auth_user_id,amount,transaction_type,reference_id,description,metadata)
 values(u,-cost,'heritage_registration_purchase',r.id,'世界遗产游戏档案登记',jsonb_build_object('site_id',p_site_id,'tier',q->'tier','influence',q->'influence','previous_registration_count',q->'owned_count'));
 return jsonb_build_object('registration',jsonb_build_object('site_id',r.site_id,'explorer_id',r.explorer_id,'status',r.status),'cost',cost,'nec_balance',balance,'influence',q->'influence');
end;$$;
revoke all on function public.get_heritage_registration_quote(uuid),public.purchase_heritage_registration(uuid,bigint) from public,anon;
grant execute on function public.get_heritage_registration_quote(uuid),public.purchase_heritage_registration(uuid,bigint) to authenticated;
revoke insert,update,delete on public.heritage_site_registrations from anon,authenticated;

create or replace function private.heritage_registration_world_event_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_user uuid; v_site public.world_heritage_sites%rowtype;
begin
 if new.status='approved' and (tg_op='INSERT' or old.status is distinct from 'approved') then
  select auth_user_id into v_user from public.explorer_profiles where explorer_id=new.explorer_id;
  select * into v_site from public.world_heritage_sites where id=new.site_id;
  perform private.publish_world_event('heritage-approved:'||new.id::text,'heritage_approved',
    '文明遗址档案重建完成：'||coalesce(v_site.name_zh,v_site.name_en,'世界遗产'),
    new.explorer_id||' 已正式收录《'||coalesce(v_site.name_zh,v_site.name_en,'世界遗产')||'》游戏档案。',
    v_user,new.explorer_id,null,24,jsonb_build_object('registration_id',new.id,'site_id',new.site_id));
  if v_user is not null then perform private.check_player_world_milestones(v_user); end if;
 end if;
 return new;
end;$$;
