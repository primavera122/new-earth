-- Keep RLS enabled. All parent lookups occur outside the recursive INSERT policy.
create or replace function private.community_comment_visible(p_post uuid,p_author uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_author is not null
 and exists(select 1 from public.community_posts p where p.id=p_post and p.status='published'
 and not exists(select 1 from public.community_user_blocks b
 where (b.user_id=auth.uid() and b.blocked_user_id=p.author_user_id)
    or (b.blocked_user_id=auth.uid() and b.user_id=p.author_user_id)))
 and not exists(select 1 from public.community_user_blocks b
 where (b.user_id=auth.uid() and b.blocked_user_id=p_author)
    or (b.blocked_user_id=auth.uid() and b.user_id=p_author));
$$;
revoke all on function private.community_comment_visible(uuid,uuid) from public,anon,authenticated;
grant execute on function private.community_comment_visible(uuid,uuid) to authenticated;

create or replace function private.validate_community_comment_insert()
returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); parent public.community_comments%rowtype;
begin
 if u is null or new.user_id is distinct from u or new.status is distinct from 'published' then
  raise exception using errcode='42501',message='评论身份或发布状态不合法。';
 end if;
 if not exists(select 1 from public.explorer_profiles p where p.auth_user_id=u and p.explorer_id=new.explorer_id) then
  raise exception using errcode='42501',message='探索者身份不匹配。';
 end if;
 perform 1 from public.community_posts p where p.id=new.post_id and p.status='published' for share;
 if not found or not private.community_comment_visible(new.post_id,u) then
  raise exception using errcode='42501',message='帖子不存在或当前不可评论。';
 end if;
 if new.parent_comment_id is not null then
  select c.* into parent from public.community_comments c where c.id=new.parent_comment_id for share;
  if not found or parent.post_id is distinct from new.post_id or parent.status is distinct from 'published'
      or not private.community_comment_visible(new.post_id,parent.user_id) then
   raise exception using errcode='42501',message='回复目标不存在、不可见或不属于当前帖子。';
  end if;
 end if;
 return new;
end;$$;
revoke all on function private.validate_community_comment_insert() from public,anon,authenticated;
create trigger validate_community_comment_before_insert before insert on public.community_comments
 for each row execute function private.validate_community_comment_insert();
alter policy "Players can comment as themselves" on public.community_comments
 with check (user_id=(select auth.uid()) and status='published');
alter policy "Published comments are readable" on public.community_comments
 using ((user_id=(select auth.uid()) or status='published') and private.community_comment_visible(post_id,user_id));
