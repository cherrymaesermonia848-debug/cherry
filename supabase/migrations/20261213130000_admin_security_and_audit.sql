-- Add server-managed audit, reset, notification, and session-revocation support.
-- Existing administrator rows and auth users are preserved.
BEGIN;

ALTER TABLE public.admin_profiles
  ADD COLUMN sessions_revoked_at timestamptz;

CREATE TABLE public.admin_activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  target_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  target_email text,
  activity_type text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  dedupe_key text UNIQUE
);
CREATE INDEX admin_activity_log_created_idx ON public.admin_activity_log (created_at DESC);
CREATE INDEX admin_activity_log_target_idx ON public.admin_activity_log (target_user_id, created_at DESC);

CREATE TABLE public.admin_login_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  email text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('login_success', 'login_failed', 'logout')),
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_login_history_created_idx ON public.admin_login_history (created_at DESC);
CREATE INDEX admin_login_history_user_idx ON public.admin_login_history (user_id, created_at DESC);

CREATE TABLE public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  target_email text,
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  dedupe_key text UNIQUE
);
CREATE INDEX admin_notifications_unread_idx ON public.admin_notifications (created_at DESC) WHERE read_at IS NULL;

CREATE TABLE public.admin_password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_password_resets_expiry_idx ON public.admin_password_resets (expires_at) WHERE used_at IS NULL;
CREATE UNIQUE INDEX admin_password_resets_one_pending_per_user ON public.admin_password_resets (user_id) WHERE used_at IS NULL;

CREATE TABLE public.admin_email_change_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  new_email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_email_change_pending_idx ON public.admin_email_change_tokens (user_id, created_at DESC) WHERE used_at IS NULL;
CREATE UNIQUE INDEX admin_email_change_one_pending_per_user ON public.admin_email_change_tokens (user_id) WHERE used_at IS NULL;

CREATE TABLE public.admin_password_reset_rate_limits (
  bucket_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0)
);
CREATE INDEX admin_password_reset_rate_limits_window_idx ON public.admin_password_reset_rate_limits (window_started_at);

ALTER TABLE public.admin_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_email_change_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_password_reset_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_activity_log, public.admin_login_history,
  public.admin_notifications, public.admin_password_resets, public.admin_email_change_tokens,
  public.admin_password_reset_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.admin_activity_log, public.admin_login_history TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_notifications TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_password_resets TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_email_change_tokens TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.admin_activity_log_id_seq, public.admin_login_history_id_seq TO service_role;

CREATE FUNCTION public.consume_admin_password_reset(p_token_hash text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  reset_user_id uuid;
BEGIN
  SELECT user_id INTO reset_user_id
  FROM public.admin_password_resets
  WHERE token_hash = p_token_hash
    AND used_at IS NULL
    AND expires_at > pg_catalog.now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE public.admin_password_resets
  SET used_at = pg_catalog.now()
  WHERE token_hash = p_token_hash;

  RETURN reset_user_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.consume_admin_password_reset(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_password_reset(text) TO service_role;

CREATE FUNCTION public.consume_admin_email_change(p_token_hash text)
RETURNS TABLE (user_id uuid, new_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  change_row public.admin_email_change_tokens%rowtype;
BEGIN
  SELECT * INTO change_row
  FROM public.admin_email_change_tokens
  WHERE token_hash = p_token_hash
    AND used_at IS NULL
    AND expires_at > pg_catalog.now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.admin_email_change_tokens
  SET used_at = pg_catalog.now()
  WHERE id = change_row.id;

  RETURN QUERY SELECT change_row.user_id, change_row.new_email;
END;
$function$;
REVOKE ALL ON FUNCTION public.consume_admin_email_change(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_email_change(text) TO service_role;

CREATE FUNCTION public.check_admin_password_reset_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_requests integer
) RETURNS TABLE (allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_now timestamptz := pg_catalog.now();
  current_started_at timestamptz;
  current_count integer;
BEGIN
  IF p_bucket_key IS NULL OR p_window_seconds < 1 OR p_max_requests < 1 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters';
  END IF;

  INSERT INTO public.admin_password_reset_rate_limits AS current_limit (bucket_key, window_started_at, request_count)
  VALUES (p_bucket_key, v_now, 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_started_at = CASE
      WHEN current_limit.window_started_at <= v_now - make_interval(secs => p_window_seconds)
        THEN v_now
      ELSE current_limit.window_started_at
    END,
    request_count = CASE
      WHEN current_limit.window_started_at <= v_now - make_interval(secs => p_window_seconds)
        THEN 1
      ELSE current_limit.request_count + 1
    END;

  SELECT window_started_at, request_count INTO current_started_at, current_count
  FROM public.admin_password_reset_rate_limits
  WHERE bucket_key = p_bucket_key;

  DELETE FROM public.admin_password_reset_rate_limits
  WHERE window_started_at < v_now - interval '1 day';

  RETURN QUERY SELECT
    current_count <= p_max_requests,
    CASE WHEN current_count <= p_max_requests THEN 0
      ELSE greatest(1, ceil(extract(epoch FROM (current_started_at + make_interval(secs => p_window_seconds) - v_now)))::integer)
    END;
END;
$function$;
REVOKE ALL ON FUNCTION public.check_admin_password_reset_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_admin_password_reset_rate_limit(text, integer, integer) TO service_role;

-- Keep the admin profile and legacy rollback row aligned only after Supabase
-- Auth confirms the email change.
CREATE FUNCTION public.sync_admin_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  old_profile_email text;
BEGIN
  IF NEW.email IS NOT DISTINCT FROM OLD.email THEN
    RETURN NEW;
  END IF;

  SELECT email INTO old_profile_email
  FROM public.admin_profiles
  WHERE user_id = NEW.id;

  IF FOUND THEN
    UPDATE public.admin_profiles
    SET email = NEW.email, updated_at = pg_catalog.now()
    WHERE user_id = NEW.id;

    UPDATE public.auth
    SET email = NEW.email
    WHERE pg_catalog.lower(email) = pg_catalog.lower(old_profile_email);
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_admin_profile_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sync_admin_profile_email_after_auth_email_update
AFTER UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_admin_profile_email();

COMMIT;
