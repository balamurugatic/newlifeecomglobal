create table public.notification_settings (
  id boolean not null default true primary key,
  email_enabled boolean not null default true,
  whatsapp_enabled boolean not null default true,
  email_subject text not null default 'NEWLIFE - Your Member ID Registration Successful',
  email_body text not null default $$Dear {{member_name}},

Welcome to NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED!

Your Member ID has been successfully created.

Member Details:
Name: {{member_name}}
Member ID: {{member_id}}
Sponsor ID: {{sponsor_id}}
Registration Date: {{registration_date}}
Status: {{status}}

Please use your Member ID to access your NEWLIFE account.

Thank you for choosing NEWLIFE.

Your Growth Is Our Mission.

NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED
Website: https://www.newlifeecom.com$$,
  whatsapp_template text not null default $$Welcome to NEWLIFE!

Dear {{member_name}},

Your NEWLIFE Member ID has been successfully created.

Member ID: {{member_id}}
Sponsor ID: {{sponsor_id}}
Registration Date: {{registration_date}}
Status: {{status}}

Login to your NEWLIFE account:
https://www.newlifeecom.com

Your Growth Is Our Mission.$$,
  updated_at timestamptz not null default now(),
  constraint notification_settings_single_row check (id)
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  member_code text not null,
  user_id uuid,
  member_name text not null,
  email text not null,
  mobile text not null,
  sponsor_id text,
  registration_date date not null default current_date,
  member_status text not null default 'active',
  email_status text not null default 'pending',
  email_attempts integer not null default 0,
  email_error text,
  email_sent_at timestamptz,
  whatsapp_status text not null default 'ready',
  whatsapp_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_events_email_status_check check (email_status in ('pending','sent','failed','skipped')),
  constraint notification_events_whatsapp_status_check check (whatsapp_status in ('ready','sent','skipped')),
  constraint notification_events_email_attempts_check check (email_attempts >= 0)
);

create index notification_events_created_at_idx on public.notification_events (created_at desc);
create index notification_events_member_code_idx on public.notification_events (member_code);

grant select on public.notification_settings to authenticated;
grant update on public.notification_settings to authenticated;
grant all on public.notification_settings to service_role;

grant select on public.notification_events to authenticated;
grant all on public.notification_events to service_role;

alter table public.notification_settings enable row level security;
alter table public.notification_events enable row level security;

create policy "Admins can read notification settings"
on public.notification_settings for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can update notification settings"
on public.notification_settings for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can read notification history"
on public.notification_events for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

insert into public.notification_settings (id)
select true
where not exists (select 1 from public.notification_settings);