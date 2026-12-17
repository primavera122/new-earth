-- PostgREST includes all supplied columns in ON CONFLICT DO UPDATE.
-- Keep the receipt identity immutable, and never rewind a newer read cursor.
create or replace function private.guard_community_receipt()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.user_id is distinct from old.user_id or new.kind is distinct from old.kind then
    raise exception using errcode='42501', message='Cannot reassign an interaction receipt';
  end if;
  new.seen_through := greatest(old.seen_through,new.seen_through);
  return new;
end;
$$;
revoke all on function private.guard_community_receipt() from public,anon,authenticated;
create trigger guard_community_receipt before update on public.community_interaction_reads
for each row execute function private.guard_community_receipt();
grant update(user_id,kind) on public.community_interaction_reads to authenticated;
