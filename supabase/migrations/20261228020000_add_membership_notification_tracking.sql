create table public.membership_application_notification_attempts (
  user_id uuid primary key references public.membership_profiles (user_id) on delete cascade,
  status text not null check (status in ('sending', 'sent', 'failed')),
  last_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text
);

alter table public.membership_application_notification_attempts enable row level security;

revoke all on table public.membership_application_notification_attempts from anon, authenticated;
grant all on table public.membership_application_notification_attempts to service_role;

create function public.claim_membership_application_notification(application_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claimed_user_id uuid;
begin
  insert into public.membership_application_notification_attempts as attempts (
    user_id,
    status,
    last_attempt_at
  )
  values (application_user_id, 'sending', now())
  on conflict (user_id) do update
    set status = 'sending',
        last_attempt_at = excluded.last_attempt_at,
        sent_at = null,
        last_error = null
    where attempts.status = 'failed'
      or (
        attempts.status = 'sending'
        and attempts.last_attempt_at < now() - interval '5 minutes'
      )
  returning user_id into claimed_user_id;

  return claimed_user_id is not null;
end;
$$;

revoke all on function public.claim_membership_application_notification(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_membership_application_notification(uuid)
  to service_role;
