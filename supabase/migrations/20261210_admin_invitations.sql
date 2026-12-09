-- Existing dashboard accounts are preserved and retain full control as MAIN_ADMIN.
alter table public.auth add column if not exists name text;
alter table public.auth add column if not exists role text not null default 'MAIN_ADMIN';
alter table public.auth add column if not exists status text not null default 'active';
alter table public.auth add column if not exists created_at timestamptz not null default now();
alter table public.auth alter column role set default 'ADMIN';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'auth_admin_role_check') then
    alter table public.auth add constraint auth_admin_role_check check (role in ('MAIN_ADMIN', 'ADMIN'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'auth_admin_status_check') then
    alter table public.auth add constraint auth_admin_status_check check (status in ('active', 'inactive'));
  end if;
end $$;

create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text,
  token_hash text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz
);

create unique index if not exists admin_invitations_pending_email_unique
  on public.admin_invitations (lower(email)) where status = 'pending';
create index if not exists admin_invitations_token_hash_idx
  on public.admin_invitations (token_hash) where token_hash is not null;

create or replace function public.accept_admin_invitation(
  p_token_hash text,
  p_password_hash text,
  p_name text
) returns table (accepted_email text, accepted_name text)
language plpgsql security definer set search_path = public as $$
declare invitation public.admin_invitations%rowtype;
begin
  select * into invitation from public.admin_invitations
    where token_hash = p_token_hash and status = 'pending'
      and accepted_at is null and revoked_at is null and expires_at > now()
    for update;
  if not found then raise exception 'This invitation is invalid, expired, revoked, or already used'; end if;
  if exists (select 1 from public.auth where lower(email) = lower(invitation.email)) then
    raise exception 'An administrator account already exists for this email';
  end if;

  insert into public.auth (email, passwd, name, role, status, created_at)
    values (invitation.email, p_password_hash, coalesce(nullif(trim(p_name), ''), invitation.name), 'ADMIN', 'active', now());
  update public.admin_invitations set status = 'accepted', accepted_at = now(), token_hash = null where id = invitation.id;
  return query select invitation.email, coalesce(nullif(trim(p_name), ''), invitation.name);
end;
$$;

revoke all on function public.accept_admin_invitation(text, text, text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.accept_admin_invitation(text, text, text) from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.accept_admin_invitation(text, text, text) from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.accept_admin_invitation(text, text, text) to service_role;
  end if;
end $$;
