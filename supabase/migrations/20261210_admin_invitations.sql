-- Admin invitation schema migration.
-- Apply this file with the Supabase migration runner, which wraps this file
-- in a transaction. Do not run its statements individually.

-- Acquire the table lock before checking the existing account count or ID
-- sequence position. The lock is released automatically if the migration aborts.
LOCK TABLE public.auth IN ACCESS EXCLUSIVE MODE;

-- Fail before changes if the production schema differs from the verified
-- assumptions. No account values or credentials are printed or changed here.
DO $preflight$
DECLARE
  existing_accounts bigint;
  max_auth_id bigint;
  id_attribute smallint;
  sequence_is_bigint boolean;
  sequence_last_value bigint;
  sequence_is_called boolean;
  sequence_increment bigint;
  sequence_max bigint;
  sequence_cycles boolean;
  next_auth_id bigint;
  auth_owner oid;
  migration_role oid;
  migration_role_bypasses_rls boolean;
  auth_uses_rls boolean;
  auth_forces_rls boolean;
BEGIN
  IF to_regclass('public.auth') IS NULL THEN
    RAISE EXCEPTION 'Expected existing table public.auth';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'auth'
      AND column_name = 'id' AND data_type = 'bigint'
      AND is_identity = 'NO' AND column_default IS NULL
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'auth' AND column_name = 'email'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'auth' AND column_name = 'passwd'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'auth' AND column_name = 'created_at'
  ) THEN
    RAISE EXCEPTION 'public.auth does not match the verified id, email, passwd, and created_at schema';
  END IF;

  SELECT a.attnum INTO id_attribute
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'public.auth'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint AS c
    WHERE c.conrelid = 'public.auth'::regclass
      AND c.contype IN ('p', 'u')
      AND c.conkey = ARRAY[id_attribute]::smallint[]
  ) THEN
    RAISE EXCEPTION 'public.auth.id must have a primary key or single-column unique constraint';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'auth'
      AND column_name IN ('name', 'role', 'status')
  ) THEN
    RAISE EXCEPTION 'An admin profile column already exists; inspect the schema before applying';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.auth'::regclass
      AND conname IN ('auth_admin_role_check', 'auth_admin_status_check')
  ) THEN
    RAISE EXCEPTION 'An admin role/status constraint name already exists on public.auth';
  END IF;

  SELECT count(*), max(id) INTO existing_accounts, max_auth_id
  FROM public.auth;

  IF existing_accounts <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one existing auth account; found %', existing_accounts;
  END IF;

  SELECT c.relowner, c.relrowsecurity, c.relforcerowsecurity
    INTO STRICT auth_owner, auth_uses_rls, auth_forces_rls
  FROM pg_catalog.pg_class AS c
  WHERE c.oid = 'public.auth'::regclass;

  SELECT r.oid, (r.rolsuper OR r.rolbypassrls)
    INTO STRICT migration_role, migration_role_bypasses_rls
  FROM pg_catalog.pg_roles AS r
  WHERE r.rolname = current_user;

  IF NOT pg_catalog.pg_has_role(migration_role, auth_owner, 'USAGE') THEN
    RAISE EXCEPTION 'The migration/function owner must own public.auth or inherit its owner privileges';
  END IF;

  IF NOT pg_catalog.has_table_privilege(migration_role, 'public.auth', 'SELECT')
     OR NOT pg_catalog.has_table_privilege(migration_role, 'public.auth', 'INSERT') THEN
    RAISE EXCEPTION 'The migration/function owner needs SELECT and INSERT privileges on public.auth';
  END IF;

  IF NOT pg_catalog.has_sequence_privilege(migration_role, 'public.auth_id_seq', 'USAGE') THEN
    RAISE EXCEPTION 'The migration/function owner needs USAGE on public.auth_id_seq';
  END IF;

  IF auth_uses_rls AND auth_forces_rls AND NOT migration_role_bypasses_rls THEN
    RAISE EXCEPTION 'The migration/function owner cannot bypass FORCE ROW LEVEL SECURITY on public.auth';
  END IF;

  IF max_auth_id = 9223372036854775807 THEN
    RAISE EXCEPTION 'public.auth.id is at the maximum bigint value; a new generated ID cannot be allocated';
  END IF;

  IF pg_catalog.to_regclass(
       pg_catalog.pg_get_serial_sequence('public.auth', 'id')
     ) IS DISTINCT FROM pg_catalog.to_regclass('public.auth_id_seq') THEN
    RAISE EXCEPTION 'public.auth_id_seq is not the sequence owned by public.auth.id';
  END IF;

  SELECT s.seqtypid = 'bigint'::regtype, s.seqincrement, s.seqmax, s.seqcycle
    INTO STRICT sequence_is_bigint, sequence_increment, sequence_max, sequence_cycles
  FROM pg_catalog.pg_sequence AS s
  JOIN pg_catalog.pg_class AS c ON c.oid = s.seqrelid
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'auth_id_seq'
    AND c.relkind = 'S';

  IF NOT sequence_is_bigint OR sequence_increment <> 1 OR sequence_cycles THEN
    RAISE EXCEPTION 'public.auth_id_seq must be a non-cycling bigint sequence with increment 1';
  END IF;

  EXECUTE 'SELECT last_value, is_called FROM public.auth_id_seq'
    INTO STRICT sequence_last_value, sequence_is_called;

  IF sequence_is_called THEN
    IF sequence_last_value = 9223372036854775807 THEN
      RAISE EXCEPTION 'public.auth_id_seq is at the maximum bigint value';
    END IF;
    next_auth_id := sequence_last_value + sequence_increment;
  ELSE
    next_auth_id := sequence_last_value;
  END IF;

  IF next_auth_id <= max_auth_id OR next_auth_id > sequence_max THEN
    RAISE EXCEPTION 'public.auth_id_seq would not generate a safe ID above the existing maximum';
  END IF;

  IF to_regclass('public.admin_invitations') IS NOT NULL THEN
    RAISE EXCEPTION 'public.admin_invitations already exists; inspect it before applying';
  END IF;

  IF to_regprocedure('public.accept_admin_invitation(text,text,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'accept_admin_invitation(text,text,text) already exists; refusing to replace it';
  END IF;

  IF to_regprocedure('gen_random_uuid()') IS NULL THEN
    RAISE EXCEPTION 'gen_random_uuid() is unavailable';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
    RAISE EXCEPTION 'Expected Supabase anon, authenticated, and service_role database roles';
  END IF;
END
$preflight$;

-- Reuse the sequence already owned by auth.id. The current verified state
-- (last_value = 1, is_called = true, increment = 1) yields 2 next. Do not
-- call setval or otherwise reset/advance that sequence during this migration.
ALTER TABLE public.auth
  ALTER COLUMN id SET DEFAULT nextval('public.auth_id_seq'::regclass);

-- Add optional profile data and role/status metadata. created_at already exists.
ALTER TABLE public.auth ADD COLUMN name text;
ALTER TABLE public.auth ADD COLUMN role text;
ALTER TABLE public.auth ADD COLUMN status text;

-- The preflight verified there is exactly one existing account. Preserve its
-- id, email, password hash, and created_at; only populate the new metadata.
UPDATE public.auth
SET role = 'MAIN_ADMIN',
    status = 'active';

-- New account rows default to ADMIN. The invitation function also specifies
-- ADMIN explicitly when inserting an invited account.
ALTER TABLE public.auth ALTER COLUMN role SET DEFAULT 'ADMIN';
ALTER TABLE public.auth ALTER COLUMN role SET NOT NULL;
ALTER TABLE public.auth ALTER COLUMN status SET DEFAULT 'active';
ALTER TABLE public.auth ALTER COLUMN status SET NOT NULL;

ALTER TABLE public.auth
  ADD CONSTRAINT auth_admin_role_check
  CHECK (role IN ('MAIN_ADMIN', 'ADMIN'));

ALTER TABLE public.auth
  ADD CONSTRAINT auth_admin_status_check
  CHECK (status IN ('active', 'inactive'));

CREATE TABLE public.admin_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text,
  token_hash text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked')),
  invited_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz
);

ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_invitations TO service_role;

CREATE UNIQUE INDEX admin_invitations_pending_email_unique
  ON public.admin_invitations (lower(email))
  WHERE status = 'pending';

CREATE INDEX admin_invitations_token_hash_idx
  ON public.admin_invitations (token_hash)
  WHERE token_hash IS NOT NULL;

CREATE FUNCTION public.accept_admin_invitation(
  p_token_hash text,
  p_password_hash text,
  p_name text
) RETURNS TABLE (accepted_email text, accepted_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  invitation public.admin_invitations%rowtype;
  account_name text;
BEGIN
  SELECT * INTO invitation
  FROM public.admin_invitations
  WHERE token_hash = p_token_hash
    AND status = 'pending'
    AND accepted_at IS NULL
    AND revoked_at IS NULL
    AND expires_at > pg_catalog.now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.auth
    WHERE pg_catalog.lower(email) = pg_catalog.lower(invitation.email)
  ) THEN
    RAISE EXCEPTION 'An administrator account already exists for this email';
  END IF;

  account_name := coalesce(nullif(pg_catalog.btrim(p_name), ''), invitation.name);

  INSERT INTO public.auth (email, passwd, name, role, status, created_at)
  VALUES (invitation.email, p_password_hash, account_name, 'ADMIN', 'active', pg_catalog.now());

  UPDATE public.admin_invitations
  SET status = 'accepted',
      accepted_at = pg_catalog.now(),
      token_hash = NULL
  WHERE id = invitation.id;

  RETURN QUERY SELECT invitation.email, account_name;
END;
$function$;

-- PostgreSQL grants EXECUTE to PUBLIC on new functions by default. Revoke it
-- and grant execution only to the server-side Supabase service role.
REVOKE ALL ON FUNCTION public.accept_admin_invitation(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_admin_invitation(text, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_admin_invitation(text, text, text) TO service_role;
