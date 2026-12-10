-- Keep the office authorization helper out of the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
alter function public.is_office_ceo() set schema private;
revoke all on function private.is_office_ceo() from public, anon;
grant execute on function private.is_office_ceo() to authenticated;

-- Stream internal messages and meetings to the CEO dashboard.
do $$
begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='office_messages') then
  alter publication supabase_realtime add table public.office_messages;
 end if;
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='office_meetings') then
  alter publication supabase_realtime add table public.office_meetings;
 end if;
end $$;
