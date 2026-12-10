-- Enable live updates for the CEO virtual-office dashboard.
alter publication supabase_realtime add table public.office_employees;
alter publication supabase_realtime add table public.office_tasks;
alter publication supabase_realtime add table public.office_activities;
