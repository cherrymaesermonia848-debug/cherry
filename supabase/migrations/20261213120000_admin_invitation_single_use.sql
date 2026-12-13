-- Enforce single-use invitation links after Auth-based account setup.
-- Successful acceptance clears the stored token hash, so it cannot be replayed.
BEGIN;

CREATE OR REPLACE FUNCTION public.complete_admin_invitation(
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
  account_name text;
BEGIN
  SELECT * INTO invitation
  FROM public.admin_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  IF invitation.status <> 'pending'
     OR invitation.accepted_at IS NOT NULL
     OR invitation.revoked_at IS NOT NULL
     OR invitation.expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This invitation is invalid, expired, revoked, or already used';
  END IF;

  SELECT email INTO auth_email
  FROM auth.users
  WHERE id = p_auth_user_id;

  IF NOT FOUND OR auth_email IS NULL OR pg_catalog.lower(auth_email) <> pg_catalog.lower(invitation.email) THEN
    RAISE EXCEPTION 'The Auth account does not match this invitation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE pg_catalog.lower(email) = pg_catalog.lower(invitation.email)
      AND user_id <> p_auth_user_id
  ) THEN
    RAISE EXCEPTION 'An administrator account already exists for this email';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.auth
    WHERE pg_catalog.lower(email) = pg_catalog.lower(invitation.email)
  ) THEN
    RAISE EXCEPTION 'An administrator account already exists for this email';
  END IF;

  account_name := coalesce(nullif(pg_catalog.btrim(p_name), ''), invitation.name);

  INSERT INTO public.admin_profiles (user_id, email, name, role, status)
  VALUES (p_auth_user_id, invitation.email, account_name, 'ADMIN', 'active');

  -- Keep the legacy account synchronized during the rollback window.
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

REVOKE ALL ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_admin_invitation(text, uuid, text, text) TO service_role;

COMMIT;
