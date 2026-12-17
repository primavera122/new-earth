create table public.community_interaction_reads (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like','comment')),
  seen_through timestamptz not null,
  primary key(user_id,kind)
);
alter table public.community_interaction_reads enable row level security;
revoke all on public.community_interaction_reads from anon, authenticated;
grant select,insert,update(seen_through) on public.community_interaction_reads to authenticated;
create policy "Only manage own interaction receipts" on public.community_interaction_reads
 for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Run as the viewer so hidden comments, profiles and removed posts follow feed visibility.
create function public.community_interactions()
returns table(kind text, actor text, subject text, detail text, happened_at timestamptz, unread boolean)
language sql stable security invoker set search_path='' as $$
 with me as (select auth.uid() uid),
 works as (select b.id,b.name from public.player_buildings b join public.explorer_profiles p using(explorer_id)
           where p.auth_user_id=(select uid from me) and b.review_status='approved' and b.is_active),
 events(k,person,item,body,ts) as (
   select 'like',l.user_id,coalesce(nullif(left(p.content,40),''),'我的动态'),null::text,l.created_at
   from public.community_post_likes l join public.community_posts p on p.id=l.post_id
   where p.author_user_id=(select uid from me) and p.status='published'
   union all
   select 'comment',c.user_id,case when parent.user_id=(select uid from me) then '回复我的评论'
     else coalesce(nullif(left(p.content,40),''),'我的动态') end,left(c.content,180),c.created_at
   from public.community_comments c join public.community_posts p on p.id=c.post_id
   left join public.community_comments parent on parent.id=c.parent_comment_id
   where c.status='published' and p.status='published'
     and (p.author_user_id=(select uid from me) or parent.user_id=(select uid from me))
   union all
   select 'like',l.user_id,w.name,null,l.created_at from public.community_building_likes l join works w on w.id=l.building_id
   union all
   select 'comment',c.user_id,w.name,left(c.content,180),c.created_at from public.community_building_comments c
    join works w on w.id=c.building_id where c.status='published'
 ), recent as (
   select e.*,row_number() over(partition by k order by ts desc,person) rn
   from events e where person<>(select uid from me)
   and not exists(select 1 from public.community_user_blocks b where b.user_id=(select uid from me) and b.blocked_user_id=e.person)
 )
 select e.k,coalesce(d.nickname,'探索者'),e.item,e.body,e.ts,(r.seen_through is null or e.ts>r.seen_through)
 from recent e left join public.community_member_directory d on d.auth_user_id=e.person
 left join public.community_interaction_reads r on r.kind=e.k and r.user_id=(select uid from me)
 where e.rn<=50 order by e.ts desc;
$$;
revoke all on function public.community_interactions() from public,anon;
grant execute on function public.community_interactions() to authenticated;
