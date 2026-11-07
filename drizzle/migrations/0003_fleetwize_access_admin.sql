-- Milestone 3: invite lifecycle, sign-in tracking, user & role administration.
-- Every write re-checks permission and writes its audit event in the same transaction.

-- ---------- New accounts start as "invited" until the invite is accepted ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _name text := COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NULLIF(NEW.raw_user_meta_data->>'name', ''), split_part(NEW.email, '@', 1));
  _status public.account_status := CASE WHEN NEW.email_confirmed_at IS NULL THEN 'invited' ELSE 'active' END;
BEGIN
  INSERT INTO public.profiles (id, full_name, email, status) VALUES (NEW.id, _name, COALESCE(NEW.email, ''), _status)
  ON CONFLICT (id) DO NOTHING;

  -- PROVISIONAL P-11: the first account ever created becomes System Admin.
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'system_admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'system_admin');
    INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, metadata)
    VALUES (NEW.id, _name, 'System Admin bootstrapped', 'user', NEW.id, _name, jsonb_build_object('rule', 'first account becomes System Admin'));
  END IF;
  RETURN NEW;
END $$;

-- ---------- Accepting the invite activates the account; every sign-in updates last activity ----------
CREATE OR REPLACE FUNCTION public.handle_user_sign_in()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _p public.profiles%ROWTYPE;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id = NEW.id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  IF _p.status = 'invited' AND NEW.email_confirmed_at IS NOT NULL THEN
    UPDATE public.profiles SET status = 'active', last_seen_at = COALESCE(NEW.last_sign_in_at, now()) WHERE id = NEW.id;
    INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label)
    VALUES (NEW.id, _p.full_name, 'Invitation accepted', 'user', NEW.id, _p.full_name);
  ELSIF NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at THEN
    UPDATE public.profiles SET last_seen_at = NEW.last_sign_in_at WHERE id = NEW.id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block sign-in because of bookkeeping.
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_user_sign_in() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_signed_in ON auth.users;
CREATE TRIGGER on_auth_user_signed_in AFTER UPDATE OF email_confirmed_at, last_sign_in_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_sign_in();

-- ---------- Account status/email can only change through the admin functions below ----------
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  -- Direct client updates run as "authenticated"; trusted functions run as their owner.
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.status IS DISTINCT FROM OLD.status OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.last_seen_at IS DISTINCT FROM OLD.last_seen_at THEN
      RAISE EXCEPTION 'Account status and email can only be changed by an administrator'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_profile_fields() FROM PUBLIC, anon, authenticated;

-- ---------- Permission rules (PROVISIONAL P-15) ----------
-- System Admin: assigns any facility role. Vehicle Manager: assigns Vehicle Analyst or Vehicle Admin
-- at facilities they manage. Nobody changes their own access.
CREATE OR REPLACE FUNCTION public.can_assign_facility_role(_actor uuid, _facility uuid, _role public.facility_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.facilities WHERE id = _facility AND active)
    AND (
      public.is_system_admin(_actor)
      OR (
        public.has_facility_role(_actor, _facility, ARRAY['vehicle_manager']::public.facility_role[])
        AND _role IN ('vehicle_analyst', 'vehicle_admin')
      )
    )
$$;

-- Account-level actions (deactivate, reactivate, resend invite): System Admin, or a Vehicle Manager
-- who manages every facility the target is actively assigned to, where the target is not a manager or System Admin.
CREATE OR REPLACE FUNCTION public.can_manage_user(_actor uuid, _target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _actor IS NOT NULL AND _actor <> _target AND public.is_active_user(_actor) AND (
    public.is_system_admin(_actor)
    OR (
      NOT public.has_role(_target, 'system_admin')
      AND EXISTS (SELECT 1 FROM public.user_facilities t WHERE t.user_id = _target AND t.active)
      AND NOT EXISTS (
        SELECT 1 FROM public.user_facilities t
        WHERE t.user_id = _target AND t.active
          AND (t.role = 'vehicle_manager'
               OR NOT public.has_facility_role(_actor, t.facility_id, ARRAY['vehicle_manager']::public.facility_role[]))
      )
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.actor_name(_uid uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT NULLIF(full_name, '') FROM public.profiles WHERE id = _uid), 'Unknown user')
$$;

-- ---------- Assign or change a facility role ----------
CREATE OR REPLACE FUNCTION public.admin_assign_facility_role(_user uuid, _facility uuid, _role public.facility_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _existing public.user_facilities%ROWTYPE;
  _target_name text;
  _fac_name text;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _user = _actor THEN
    RAISE EXCEPTION 'You cannot change your own access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT full_name INTO _target_name FROM public.profiles WHERE id = _user;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'no_data_found'; END IF;
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _facility;
  IF NOT public.can_assign_facility_role(_actor, _facility, _role) THEN
    RAISE EXCEPTION 'You are not allowed to assign this role at this facility' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO _existing FROM public.user_facilities WHERE user_id = _user AND facility_id = _facility;
  IF FOUND AND _existing.active AND _existing.role = 'vehicle_manager' AND NOT public.is_system_admin(_actor) THEN
    RAISE EXCEPTION 'Only a System Admin can change a Vehicle Manager''s access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF FOUND AND _existing.active AND _existing.role = _role THEN
    RETURN;
  END IF;

  INSERT INTO public.user_facilities (user_id, facility_id, role, active, granted_by)
  VALUES (_user, _facility, _role, true, _actor)
  ON CONFLICT (user_id, facility_id) DO UPDATE SET role = EXCLUDED.role, active = true, granted_by = EXCLUDED.granted_by;

  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, before_data, after_data)
  VALUES (
    _actor, public.actor_name(_actor),
    CASE WHEN FOUND AND _existing.active THEN 'Facility role changed' ELSE 'Facility role assigned' END,
    'user', _user, _target_name, _facility,
    CASE WHEN FOUND AND _existing.active THEN jsonb_build_object('role', _existing.role, 'facility', _fac_name) END,
    jsonb_build_object('role', _role, 'facility', _fac_name)
  );
END $$;

-- ---------- Remove a facility assignment ----------
CREATE OR REPLACE FUNCTION public.admin_remove_facility_role(_user uuid, _facility uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _existing public.user_facilities%ROWTYPE;
  _target_name text;
  _fac_name text;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _user = _actor THEN
    RAISE EXCEPTION 'You cannot change your own access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO _existing FROM public.user_facilities WHERE user_id = _user AND facility_id = _facility AND active;
  IF NOT FOUND THEN RETURN; END IF;
  IF NOT (public.is_system_admin(_actor)
          OR (public.has_facility_role(_actor, _facility, ARRAY['vehicle_manager']::public.facility_role[])
              AND _existing.role <> 'vehicle_manager')) THEN
    RAISE EXCEPTION 'You are not allowed to remove this assignment' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT full_name INTO _target_name FROM public.profiles WHERE id = _user;
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _facility;

  UPDATE public.user_facilities SET active = false, granted_by = _actor WHERE id = _existing.id;
  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, before_data)
  VALUES (_actor, public.actor_name(_actor), 'Facility access removed', 'user', _user, _target_name, _facility,
          jsonb_build_object('role', _existing.role, 'facility', _fac_name));
END $$;

-- ---------- Deactivate / reactivate an account ----------
CREATE OR REPLACE FUNCTION public.admin_set_account_status(_user uuid, _active boolean, _reason text DEFAULT NULL)
RETURNS public.account_status LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _p public.profiles%ROWTYPE;
  _new public.account_status;
  _confirmed boolean;
BEGIN
  IF NOT public.can_manage_user(_actor, _user) THEN
    RAISE EXCEPTION 'You are not allowed to change this account' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO _p FROM public.profiles WHERE id = _user;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'no_data_found'; END IF;
  IF NOT _active AND NULLIF(btrim(COALESCE(_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required to deactivate an account' USING ERRCODE = 'check_violation';
  END IF;

  IF _active THEN
    SELECT email_confirmed_at IS NOT NULL INTO _confirmed FROM auth.users WHERE id = _user;
    _new := CASE WHEN COALESCE(_confirmed, false) THEN 'active' ELSE 'invited' END;
  ELSE
    _new := 'deactivated';
  END IF;
  IF _p.status = _new THEN RETURN _new; END IF;

  UPDATE public.profiles SET status = _new WHERE id = _user;
  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, reason, before_data, after_data)
  VALUES (_actor, public.actor_name(_actor),
          CASE WHEN _active THEN 'Account reactivated' ELSE 'Account deactivated' END,
          'user', _user, _p.full_name, NULLIF(btrim(COALESCE(_reason, '')), ''),
          jsonb_build_object('status', _p.status), jsonb_build_object('status', _new));
  RETURN _new;
END $$;

-- ---------- Grant / revoke System Admin (System Admin only, never yourself) ----------
CREATE OR REPLACE FUNCTION public.admin_set_system_admin(_user uuid, _grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _name text;
BEGIN
  IF NOT public.is_system_admin(_actor) THEN
    RAISE EXCEPTION 'Only a System Admin can change System Admin access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _user = _actor THEN
    RAISE EXCEPTION 'You cannot change your own access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT full_name INTO _name FROM public.profiles WHERE id = _user;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'no_data_found'; END IF;

  IF _grant THEN
    IF public.has_role(_user, 'system_admin') THEN RETURN; END IF;
    INSERT INTO public.user_roles (user_id, role, granted_by) VALUES (_user, 'system_admin', _actor);
  ELSE
    IF NOT public.has_role(_user, 'system_admin') THEN RETURN; END IF;
    DELETE FROM public.user_roles WHERE user_id = _user AND role = 'system_admin';
  END IF;
  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label)
  VALUES (_actor, public.actor_name(_actor),
          CASE WHEN _grant THEN 'System Admin granted' ELSE 'System Admin revoked' END,
          'user', _user, _name);
END $$;

-- ---------- Pre-check before an invitation is sent (raises if any requested access is not allowed) ----------
CREATE OR REPLACE FUNCTION public.admin_check_invite(_assignments jsonb, _make_system_admin boolean)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _a jsonb;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _make_system_admin AND NOT public.is_system_admin(_actor) THEN
    RAISE EXCEPTION 'Only a System Admin can grant System Admin access' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT _make_system_admin AND jsonb_array_length(COALESCE(_assignments, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Assign at least one facility role' USING ERRCODE = 'check_violation';
  END IF;
  FOR _a IN SELECT * FROM jsonb_array_elements(COALESCE(_assignments, '[]'::jsonb)) LOOP
    IF NOT public.can_assign_facility_role(_actor, (_a->>'facility_id')::uuid, (_a->>'role')::public.facility_role) THEN
      RAISE EXCEPTION 'You are not allowed to assign one of the requested roles' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.admin_assert_can_manage_user(_user uuid)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_manage_user(auth.uid(), _user) THEN
    RAISE EXCEPTION 'You are not allowed to change this account' USING ERRCODE = 'insufficient_privilege';
  END IF;
END $$;

-- ---------- Privileges ----------
REVOKE ALL ON FUNCTION public.can_assign_facility_role(uuid, uuid, public.facility_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_user(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.actor_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_assign_facility_role(uuid, uuid, public.facility_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_remove_facility_role(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_account_status(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_system_admin(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_check_invite(jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_assert_can_manage_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_assign_facility_role(uuid, uuid, public.facility_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_user(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.actor_name(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_assign_facility_role(uuid, uuid, public.facility_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_facility_role(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_account_status(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_system_admin(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_check_invite(jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assert_can_manage_user(uuid) TO authenticated;
