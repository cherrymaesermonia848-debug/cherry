-- Move admin authorization data out of the legacy credential table.
-- Apply this migration before importing legacy users or deploying the new
-- sign-in code. It deliberately preserves public.auth for rollback.
BEGIN;

CREATE TABLE public.admin_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL,
  name text,
  role text NOT NULL CHECK (role IN ('MAIN_ADMIN', 'ADMIN')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX admin_profiles_email_lower_unique
  ON public.admin_profiles (lower(email));

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_profiles TO service_role;

-- Create an invited user's admin profile and consume the invitation in one
-- database transaction. Auth user creation happens through the trusted Auth
-- Admin API before this RPC; retries are safe when the RPC response is lost.
CREATE FUNCTION public.complete_admin_invitation(
  p_token_hash text,
  p_auth_user_id uuid,
  p_name text,
  p_password_hash text
) RETURNS TABLE (accepted_email text, accepted_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  invitation public.admin_invitations%rowtype;
  auth_email text;
  profile public.admin_profiles%rowtype;
  account_name text;
BEGIN
  SELECT * INTO invitation
  FROM public.admin_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  -- Retaining the one-way token hash for accepted invitations lets a retry
  -- confirm a completed operation without making the original token usable.
  IF invitation.status = 'accepted' THEN
    SELECT * INTO profile
    FROM public.admin_profiles
    WHERE user_id = p_auth_user_id;

    IF FOUND AND lower(profile.email) = lower(invitation.email) AND profile.role = 'ADMIN' THEN
      RETURN QUERY SELECT profile.email, profile.name;
      RETURN;
    END IF;

    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  IF invitation.status <> 'pending'
     OR invitation.accepted_at IS NOT NULL
     OR invitation.revoked_at IS NOT NULL
     OR invitation.expires_at <= now() THEN
    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  SELECT email INTO auth_email
  FROM auth.users
  WHERE id = p_auth_user_id;

  IF NOT FOUND OR auth_email IS NULL OR lower(auth_email) <> lower(invitation.email) THEN
    RAISE EXCEPTION 'The Auth account does not match this invitation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE lower(email) = lower(invitation.email)
      AND user_id <> p_auth_user_id
  ) THEN
    RAISE EXCEPTION 'An administrator account already exists for this email';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.auth
    WHERE lower(email) = lower(invitation.email)
  ) THEN
    RAISE EXCEPTION 'An administrator account already exists for this email';
  END IF;

  account_name := coalesce(nullif(btrim(p_name), ''), invitation.name);

  INSERT INTO public.admin_profiles (user_id, email, name, role, status)
  VALUES (p_auth_user_id, invitation.email, account_name, 'ADMIN', 'active');

  -- Keep the old bcrypt-backed row synchronized during the rollback window.
  INSERT INTO public.auth (email, passwd, name, role, status, created_at)
  VALUES (invitation.email, p_password_hash, account_name, 'ADMIN', 'active', now());

  UPDATE public.admin_invitations
  SET status = 'accepted', accepted_at = now()
  WHERE id = invitation.id;

  RETURN QUERY SELECT invitation.email, account_name;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) TO service_role;

-- Keep status changes consistent in the new profile and legacy table, so the
-- previous application version can be restored without reactivating disabled
-- accounts accidentally.
CREATE FUNCTION public.set_admin_profile_status(
  p_user_id uuid,
  p_status text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  profile_email text;
  legacy_rows integer;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('active', 'inactive') THEN
    RAISE EXCEPTION 'Invalid administrator status';
  END IF;

  UPDATE public.admin_profiles
  SET status = p_status, updated_at = now()
  WHERE user_id = p_user_id
  RETURNING email INTO profile_email;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.auth
  SET status = p_status
  WHERE lower(email) = lower(profile_email);

  GET DIAGNOSTICS legacy_rows = ROW_COUNT;
  IF legacy_rows <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one matching legacy administrator row';
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_admin_profile_status(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_admin_profile_status(uuid, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_admin_profile_status(uuid, text) TO service_role;

COMMIT;
