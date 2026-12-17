-- Check protected owner_id and both directions of blocks without exposing either.
create or replace function private.community_building_visible(p_building uuid,p_author uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_author is not null and exists (
   select 1 from public.player_buildings b
   where b.id=p_building and b.review_status='approved' and b.is_active
     and not exists (
       select 1 from public.community_user_blocks bl
       where (bl.user_id=auth.uid() and bl.blocked_user_id in (b.owner_id,p_author))
          or (bl.blocked_user_id=auth.uid() and bl.user_id in (b.owner_id,p_author))
     )
 );
$$;
revoke all on function private.community_building_visible(uuid,uuid) from public,anon,authenticated;
grant execute on function private.community_building_visible(uuid,uuid) to authenticated;

alter policy "Players can comment on approved buildings" on public.community_building_comments
 with check (
    user_id=(select auth.uid()) and status='published'
    and exists (select 1 from public.explorer_profiles p
                where p.auth_user_id=(select auth.uid())
                  and p.explorer_id=community_building_comments.explorer_id)
    and private.community_building_visible(building_id,user_id)
 );
alter policy "Approved building comments are readable" on public.community_building_comments
 using (status='published' and private.community_building_visible(building_id,user_id));
alter policy "Players can like approved buildings once" on public.community_building_likes
 with check (user_id=(select auth.uid()) and private.community_building_visible(building_id,user_id));

-- Only the recipient of a visible message may mark it read, once.
grant update (read_at) on public.community_dm_messages to authenticated;
create policy "Recipients mark incoming messages read" on public.community_dm_messages
 for update to authenticated
 using (read_at is null and sender_user_id<>(select auth.uid()) and exists (
   select 1 from public.community_dm_threads t where t.id=community_dm_messages.thread_id
     and (select auth.uid()) in (t.user_low,t.user_high)
     and community_dm_messages.sender_user_id in (t.user_low,t.user_high)))
 with check (read_at is not null and sender_user_id<>(select auth.uid()) and exists (
   select 1 from public.community_dm_threads t where t.id=community_dm_messages.thread_id
     and (select auth.uid()) in (t.user_low,t.user_high)
     and community_dm_messages.sender_user_id in (t.user_low,t.user_high)));

-- Summaries use the same membership/visibility rules as the chat itself.
create or replace function public.community_unread_counts()
returns table(thread_id uuid,unread_count bigint)
language sql stable security invoker set search_path='' as $$
 select m.thread_id,count(*) from public.community_dm_messages m
 where m.read_at is null and m.sender_user_id<>(select auth.uid())
 group by m.thread_id;
$$;
revoke all on function public.community_unread_counts() from public,anon;
grant execute on function public.community_unread_counts() to authenticated;
