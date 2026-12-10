-- Keep activity and audit history append-only for authenticated CEO sessions.
drop policy if exists office_activities_ceo_all on public.office_activities;
create policy office_activities_ceo_select on public.office_activities
  for select to authenticated using (public.is_office_ceo());
create policy office_activities_ceo_insert on public.office_activities
  for insert to authenticated with check (public.is_office_ceo());

drop policy if exists office_audit_log_ceo_all on public.office_audit_log;
create policy office_audit_log_ceo_select on public.office_audit_log
  for select to authenticated using (public.is_office_ceo());
create policy office_audit_log_ceo_insert on public.office_audit_log
  for insert to authenticated with check (public.is_office_ceo());

revoke update, delete on public.office_activities, public.office_audit_log from authenticated;
grant select, insert on public.office_activities, public.office_audit_log to authenticated;
