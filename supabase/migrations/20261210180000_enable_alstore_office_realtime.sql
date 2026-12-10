-- Enable live updates for the CEO virtual-office dashboard (safe to re-run).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='office_employees') then
    alter publication supabase_realtime add table public.office_employees;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='office_tasks') then
    alter publication supabase_realtime add table public.office_tasks;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='office_activities') then
    alter publication supabase_realtime add table public.office_activities;
  end if;
end $$;
