-- AL-STORE OFFICIAL virtual office backend
-- Additive only: does not modify commerce, balance, checkout, or payment tables.
create or replace function public.is_office_ceo()
returns boolean language sql stable security definer
set search_path = public, auth
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'alpintandjung@gmail.com'
    and exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin');
$$;

create table if not exists public.office_employees (
 id uuid primary key default gen_random_uuid(),
 role_key text not null unique,
 title text not null,
 department text not null,
 display_name text,
 personality jsonb not null default '{}'::jsonb,
 status text not null default 'offline' check(status in ('offline','idle','working','meeting','break','error')),
 is_enabled boolean not null default false,
 avatar_config jsonb not null default '{}'::jsonb,
 model_config jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.office_tasks (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text,
 status text not null default 'backlog' check(status in ('backlog','queued','in_progress','blocked','review','done','cancelled')),
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 assigned_to uuid references public.office_employees(id) on delete set null,
 created_by text not null default 'ceo',
 due_at timestamptz, started_at timestamptz, completed_at timestamptz,
 result jsonb not null default '{}'::jsonb,
 requires_ceo_approval boolean not null default false,
 approved_at timestamptz,
 approved_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.office_activities (
 id bigint generated always as identity primary key,
 employee_id uuid references public.office_employees(id) on delete set null,
 task_id uuid references public.office_tasks(id) on delete set null,
 activity_type text not null, summary text not null,
 details jsonb not null default '{}'::jsonb,
 occurred_at timestamptz not null default now()
);
create table if not exists public.office_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_key text not null default 'main',
 sender_employee_id uuid references public.office_employees(id) on delete set null,
 recipient_employee_id uuid references public.office_employees(id) on delete set null,
 sender_type text not null default 'employee' check(sender_type in ('employee','ceo','system')),
 body text not null,
 message_type text not null default 'chat' check(message_type in ('chat','thought_summary','handoff','decision','system')),
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table if not exists public.office_meetings (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 meeting_type text not null default 'project' check(meeting_type in ('daily','weekly','project','emergency','spontaneous')),
 status text not null default 'scheduled' check(status in ('scheduled','in_progress','completed','cancelled')),
 agenda jsonb not null default '[]'::jsonb,
 attendee_ids uuid[] not null default '{}'::uuid[],
 started_at timestamptz, ended_at timestamptz,
 minutes text, decisions jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now()
);
create table if not exists public.office_memory (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid references public.office_employees(id) on delete cascade,
 memory_scope text not null check(memory_scope in ('private','shared')),
 category text not null default 'general',
 content text not null,
 importance smallint not null default 3 check(importance between 1 and 5),
 source_task_id uuid references public.office_tasks(id) on delete set null,
 expires_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint office_memory_scope_owner_check check((memory_scope='private' and employee_id is not null) or memory_scope='shared')
);
create table if not exists public.office_audit_log (
 id bigint generated always as identity primary key,
 actor_type text not null check(actor_type in ('ceo','employee','system')),
 actor_employee_id uuid references public.office_employees(id) on delete set null,
 actor_user_id uuid references auth.users(id) on delete set null,
 action text not null, target_type text not null, target_id text,
 summary text not null, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

create index if not exists office_tasks_status_created_idx on public.office_tasks(status,created_at desc);
create index if not exists office_tasks_assignee_idx on public.office_tasks(assigned_to,status);
create index if not exists office_activities_time_idx on public.office_activities(occurred_at desc);
create index if not exists office_activities_employee_time_idx on public.office_activities(employee_id,occurred_at desc);
create index if not exists office_messages_conversation_time_idx on public.office_messages(conversation_key,created_at);
create index if not exists office_meetings_status_time_idx on public.office_meetings(status,started_at desc);
create index if not exists office_memory_employee_scope_idx on public.office_memory(employee_id,memory_scope,updated_at desc);
create index if not exists office_audit_log_time_idx on public.office_audit_log(created_at desc);

insert into public.office_employees(role_key,title,department) values
 ('coo','Chief Operating Officer','Operations'),
 ('customer_relations','Customer Relations Manager','Customer Relations'),
 ('finance','Finance Manager','Finance'),
 ('product','Product Manager','Product'),
 ('marketing','Marketing Manager','Marketing'),
 ('cto','Chief Technology Officer','Technology'),
 ('business_intelligence','Business Intelligence Analyst','Intelligence'),
 ('qa_risk','Quality Assurance & Risk Manager','Quality & Risk')
on conflict(role_key) do nothing;

alter table public.office_employees enable row level security;
alter table public.office_tasks enable row level security;
alter table public.office_activities enable row level security;
alter table public.office_messages enable row level security;
alter table public.office_meetings enable row level security;
alter table public.office_memory enable row level security;
alter table public.office_audit_log enable row level security;

drop policy if exists office_employees_ceo_all on public.office_employees;
create policy office_employees_ceo_all on public.office_employees for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_tasks_ceo_all on public.office_tasks;
create policy office_tasks_ceo_all on public.office_tasks for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_activities_ceo_all on public.office_activities;
create policy office_activities_ceo_all on public.office_activities for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_messages_ceo_all on public.office_messages;
create policy office_messages_ceo_all on public.office_messages for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_meetings_ceo_all on public.office_meetings;
create policy office_meetings_ceo_all on public.office_meetings for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_memory_ceo_all on public.office_memory;
create policy office_memory_ceo_all on public.office_memory for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());
drop policy if exists office_audit_log_ceo_all on public.office_audit_log;
create policy office_audit_log_ceo_all on public.office_audit_log for all to authenticated using(public.is_office_ceo()) with check(public.is_office_ceo());

grant select,insert,update,delete on public.office_employees,public.office_tasks,public.office_activities,public.office_messages,public.office_meetings,public.office_memory,public.office_audit_log to authenticated;
