-- Milestone 5: transactional movement workflows (check-in, temporary handover, return,
-- permanent ownership transfer, facility transfer, reversal).

-- ---------- Permission & state helpers ----------

-- Any active facility member (Analyst, Admin, Manager) or System Admin can record routine custody movements.
CREATE OR REPLACE FUNCTION public.can_record_movement(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND (
    public.is_system_admin(_uid)
    OR public.has_facility_role(_uid, _facility, ARRAY['vehicle_analyst','vehicle_admin','vehicle_manager']::public.facility_role[])
  )
$$;

-- PROVISIONAL P-09: Permanent ownership transfer requires Vehicle Manager at the facility or System Admin.
CREATE OR REPLACE FUNCTION public.can_authorise_ownership_transfer(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND (
    public.is_system_admin(_uid)
    OR public.has_facility_role(_uid, _facility, ARRAY['vehicle_manager']::public.facility_role[])
  )
$$;

-- PROVISIONAL P-22: Facility transfer requires Vehicle Admin or Vehicle Manager at the source facility, or System Admin.
CREATE OR REPLACE FUNCTION public.can_transfer_facility(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND (
    public.is_system_admin(_uid)
    OR public.has_facility_role(_uid, _facility, ARRAY['vehicle_admin','vehicle_manager']::public.facility_role[])
  )
$$;

-- PROVISIONAL P-10: Reversals require Vehicle Manager at the facility or System Admin.
CREATE OR REPLACE FUNCTION public.can_reverse_movement(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND (
    public.is_system_admin(_uid)
    OR public.has_facility_role(_uid, _facility, ARRAY['vehicle_manager']::public.facility_role[])
  )
$$;

-- PROVISIONAL P-03: Open High/Critical maintenance records block temporary handover.
CREATE OR REPLACE FUNCTION public.vehicle_has_blocking_maintenance(_vehicle uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.maintenance_work_orders
    WHERE vehicle_id = _vehicle
      AND blocks_availability = true
      AND status NOT IN ('closed', 'cancelled')
  )
$$;

-- Internal odometer check shared by movement functions.
CREATE OR REPLACE FUNCTION public.movement_validate_odometer(_odometer integer)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF _odometer IS NOT NULL AND (_odometer < 0 OR _odometer > 5000000) THEN
    RAISE EXCEPTION 'Odometer must be between 0 and 5,000,000 km' USING ERRCODE = 'check_violation';
  END IF;
END $$;

-- ---------- 1. Check-in ----------
CREATE OR REPLACE FUNCTION public.movement_check_in(
  _vehicle uuid,
  _expected_version integer,
  _odometer_km integer DEFAULT NULL,
  _condition_note text DEFAULT NULL,
  _reason text DEFAULT NULL,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _old public.vehicles%ROWTYPE;
  _fac_name text;
  _existing uuid;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _note text := nullif(btrim(coalesce(_condition_note, '')), '');
  _reason_clean text := nullif(btrim(coalesce(_reason, '')), '');
  _from text;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND vehicle_id = _vehicle AND movement_type = 'check_in';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_record_movement(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Your role at this facility does not allow recording check-ins' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF _old.operational_status = 'in_custody' THEN
    RAISE EXCEPTION 'This vehicle is currently in temporary custody. Record a Return instead of a Check-in.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF _old.operational_status NOT IN ('registered', 'inactive') THEN
    RAISE EXCEPTION 'Only registered or inactive vehicles can be checked in'
      USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.movement_validate_odometer(_odometer_km);
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _old.facility_id;
  _actor_label := public.actor_name(_actor);
  _from := CASE WHEN _old.operational_status = 'inactive' THEN 'Inactive' ELSE 'Registration' END;

  UPDATE public.vehicles SET
    operational_status = 'in_facility',
    current_custodian_name = NULL,
    current_custodian_phone = NULL,
    odometer_km = COALESCE(_odometer_km, odometer_km),
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, from_label, to_label,
    reason, odometer_km, condition_note, actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'check_in', _old.facility_id, _from, _fac_name,
    _reason_clean, _odometer_km, _note, _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Vehicle checked in', 'movement', _mov.id, _old.registration_number, _old.facility_id, _reason_clean,
    jsonb_build_object('operational_status', _old.operational_status, 'odometer_km', _old.odometer_km),
    jsonb_build_object('operational_status', 'in_facility', 'odometer_km', COALESCE(_odometer_km, _old.odometer_km), 'movement_ref', _mov.ref)
  );

  RETURN _mov.id;
END $$;

-- ---------- 2. Temporary handover (never changes legal_owner) ----------
CREATE OR REPLACE FUNCTION public.movement_temporary_handover(
  _vehicle uuid,
  _expected_version integer,
  _custodian_name text,
  _custodian_phone text,
  _reason text,
  _odometer_km integer DEFAULT NULL,
  _condition_note text DEFAULT NULL,
  _expected_return_at timestamptz DEFAULT NULL,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _old public.vehicles%ROWTYPE;
  _fac_name text;
  _existing uuid;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _cust_name text := btrim(coalesce(_custodian_name, ''));
  _cust_phone text := btrim(coalesce(_custodian_phone, ''));
  _reason_clean text := btrim(coalesce(_reason, ''));
  _note text := nullif(btrim(coalesce(_condition_note, '')), '');
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND vehicle_id = _vehicle AND movement_type = 'temporary_handover';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_record_movement(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Your role at this facility does not allow recording temporary handovers' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF _old.operational_status <> 'in_facility' THEN
    RAISE EXCEPTION 'Vehicle must be in a facility before a temporary handover can be recorded'
      USING ERRCODE = 'check_violation';
  END IF;
  IF public.vehicle_has_blocking_maintenance(_old.id) THEN
    RAISE EXCEPTION 'Temporary handover is blocked while a High or Critical maintenance record is open for this vehicle'
      USING ERRCODE = 'check_violation';
  END IF;
  IF length(_cust_name) < 2 OR length(_cust_name) > 120 THEN
    RAISE EXCEPTION 'Enter the receiving custodian''s name' USING ERRCODE = 'check_violation';
  END IF;
  IF length(_cust_phone) < 5 OR length(_cust_phone) > 40 THEN
    RAISE EXCEPTION 'Enter the receiving custodian''s phone number' USING ERRCODE = 'check_violation';
  END IF;
  IF length(_reason_clean) < 3 OR length(_reason_clean) > 300 THEN
    RAISE EXCEPTION 'Enter a reason for the temporary handover' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.movement_validate_odometer(_odometer_km);
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _old.facility_id;
  _actor_label := public.actor_name(_actor);

  UPDATE public.vehicles SET
    operational_status = 'in_custody',
    current_custodian_name = _cust_name,
    current_custodian_phone = _cust_phone,
    odometer_km = COALESCE(_odometer_km, odometer_km),
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, from_label, to_label,
    custodian_name, custodian_phone, reason, odometer_km, condition_note, expected_return_at,
    actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'temporary_handover', _old.facility_id, _fac_name, _cust_name,
    _cust_name, _cust_phone, _reason_clean, _odometer_km, _note, _expected_return_at,
    _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Temporary handover recorded', 'movement', _mov.id, _old.registration_number, _old.facility_id, _reason_clean,
    jsonb_build_object('operational_status', _old.operational_status, 'current_custodian_name', _old.current_custodian_name),
    jsonb_build_object('operational_status', 'in_custody', 'current_custodian_name', _cust_name, 'movement_ref', _mov.ref)
  );

  RETURN _mov.id;
END $$;

-- ---------- 3. Return from temporary custody ----------
CREATE OR REPLACE FUNCTION public.movement_return(
  _vehicle uuid,
  _expected_version integer,
  _odometer_km integer DEFAULT NULL,
  _condition_note text DEFAULT NULL,
  _reason text DEFAULT NULL,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _old public.vehicles%ROWTYPE;
  _fac_name text;
  _existing uuid;
  _handover_id uuid;
  _from text;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _note text := nullif(btrim(coalesce(_condition_note, '')), '');
  _reason_clean text := nullif(btrim(coalesce(_reason, '')), '');
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND vehicle_id = _vehicle AND movement_type = 'return';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_record_movement(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Your role at this facility does not allow recording returns' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF _old.operational_status <> 'in_custody' THEN
    RAISE EXCEPTION 'Only a vehicle in temporary custody can be returned' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.movement_validate_odometer(_odometer_km);
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _old.facility_id;
  SELECT id INTO _handover_id FROM public.movements
  WHERE vehicle_id = _old.id AND movement_type = 'temporary_handover'
  ORDER BY occurred_at DESC, recorded_at DESC LIMIT 1;

  _from := COALESCE(NULLIF(_old.current_custodian_name, ''), 'Temporary custodian');
  _actor_label := public.actor_name(_actor);

  UPDATE public.vehicles SET
    operational_status = 'in_facility',
    current_custodian_name = NULL,
    current_custodian_phone = NULL,
    odometer_km = COALESCE(_odometer_km, odometer_km),
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, from_label, to_label,
    custodian_name, custodian_phone, reason, odometer_km, condition_note, related_movement_id,
    actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'return', _old.facility_id, _from, _fac_name,
    _old.current_custodian_name, _old.current_custodian_phone, _reason_clean, _odometer_km, _note, _handover_id,
    _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Vehicle returned from custody', 'movement', _mov.id, _old.registration_number, _old.facility_id, _reason_clean,
    jsonb_build_object('operational_status', _old.operational_status, 'current_custodian_name', _old.current_custodian_name),
    jsonb_build_object('operational_status', 'in_facility', 'current_custodian_name', NULL, 'movement_ref', _mov.ref)
  );

  RETURN _mov.id;
END $$;

-- ---------- 4. Permanent ownership transfer (Manager or System Admin only) ----------
CREATE OR REPLACE FUNCTION public.movement_ownership_transfer(
  _vehicle uuid,
  _expected_version integer,
  _new_owner text,
  _effective_date date,
  _reason text,
  _odometer_km integer DEFAULT NULL,
  _condition_note text DEFAULT NULL,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _old public.vehicles%ROWTYPE;
  _existing uuid;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _owner_clean text := btrim(coalesce(_new_owner, ''));
  _reason_clean text := btrim(coalesce(_reason, ''));
  _note text := nullif(btrim(coalesce(_condition_note, '')), '');
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND vehicle_id = _vehicle AND movement_type = 'ownership_transfer';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_authorise_ownership_transfer(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Only a Vehicle Manager at this facility or a System Admin can authorise a permanent ownership transfer'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF _old.operational_status = 'in_custody' THEN
    RAISE EXCEPTION 'Return the vehicle from temporary custody before recording a permanent ownership transfer'
      USING ERRCODE = 'check_violation';
  END IF;
  IF _old.operational_status NOT IN ('in_facility', 'registered') THEN
    RAISE EXCEPTION 'Permanent ownership transfer is only allowed for registered or in-facility vehicles'
      USING ERRCODE = 'check_violation';
  END IF;
  IF length(_owner_clean) < 2 OR length(_owner_clean) > 120 THEN
    RAISE EXCEPTION 'Enter the new legal owner' USING ERRCODE = 'check_violation';
  END IF;
  IF lower(_owner_clean) = lower(_old.legal_owner) THEN
    RAISE EXCEPTION 'The new legal owner must be different from the current legal owner' USING ERRCODE = 'check_violation';
  END IF;
  IF _effective_date IS NULL THEN
    RAISE EXCEPTION 'Enter the effective date of the transfer' USING ERRCODE = 'check_violation';
  END IF;
  IF length(_reason_clean) < 3 OR length(_reason_clean) > 300 THEN
    RAISE EXCEPTION 'Enter a reason for the permanent ownership transfer' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.movement_validate_odometer(_odometer_km);
  _actor_label := public.actor_name(_actor);

  UPDATE public.vehicles SET
    legal_owner = _owner_clean,
    operational_status = 'ownership_transferred',
    current_custodian_name = NULL,
    current_custodian_phone = NULL,
    odometer_km = COALESCE(_odometer_km, odometer_km),
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, from_label, to_label,
    previous_owner, new_owner, effective_date, reason, odometer_km, condition_note,
    actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'ownership_transfer', _old.facility_id, _old.legal_owner, _owner_clean,
    _old.legal_owner, _owner_clean, _effective_date, _reason_clean, _odometer_km, _note,
    _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Permanent ownership transfer authorised', 'movement', _mov.id, _old.registration_number, _old.facility_id, _reason_clean,
    jsonb_build_object('legal_owner', _old.legal_owner, 'operational_status', _old.operational_status),
    jsonb_build_object('legal_owner', _owner_clean, 'operational_status', 'ownership_transferred', 'effective_date', _effective_date, 'movement_ref', _mov.ref)
  );

  RETURN _mov.id;
END $$;

-- ---------- 5. Facility transfer ----------
CREATE OR REPLACE FUNCTION public.movement_facility_transfer(
  _vehicle uuid,
  _expected_version integer,
  _destination_facility uuid,
  _reason text,
  _odometer_km integer DEFAULT NULL,
  _condition_note text DEFAULT NULL,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _old public.vehicles%ROWTYPE;
  _from_name text;
  _to_name text;
  _existing uuid;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _reason_clean text := btrim(coalesce(_reason, ''));
  _note text := nullif(btrim(coalesce(_condition_note, '')), '');
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND vehicle_id = _vehicle AND movement_type = 'facility_transfer';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_transfer_facility(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Your role at this facility does not allow transferring vehicles to another facility'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF _old.operational_status = 'in_custody' THEN
    RAISE EXCEPTION 'Return the vehicle from temporary custody before transferring it to another facility'
      USING ERRCODE = 'check_violation';
  END IF;
  IF _old.operational_status NOT IN ('in_facility', 'registered') THEN
    RAISE EXCEPTION 'Only registered or in-facility vehicles can be transferred to another facility'
      USING ERRCODE = 'check_violation';
  END IF;
  IF _destination_facility IS NULL OR _destination_facility = _old.facility_id THEN
    RAISE EXCEPTION 'Choose a different active destination facility' USING ERRCODE = 'check_violation';
  END IF;
  SELECT name INTO _to_name FROM public.facilities WHERE id = _destination_facility AND active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That destination facility is not active' USING ERRCODE = 'check_violation';
  END IF;
  IF length(_reason_clean) < 3 OR length(_reason_clean) > 300 THEN
    RAISE EXCEPTION 'Enter a reason for the facility transfer' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.movement_validate_odometer(_odometer_km);
  SELECT name INTO _from_name FROM public.facilities WHERE id = _old.facility_id;
  _actor_label := public.actor_name(_actor);

  UPDATE public.vehicles SET
    facility_id = _destination_facility,
    odometer_km = COALESCE(_odometer_km, odometer_km),
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, destination_facility_id, from_label, to_label,
    reason, odometer_km, condition_note, actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'facility_transfer', _old.facility_id, _destination_facility, _from_name, _to_name,
    _reason_clean, _odometer_km, _note, _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Facility transfer recorded', 'movement', _mov.id, _old.registration_number, _old.facility_id, _reason_clean,
    jsonb_build_object('facility', _from_name),
    jsonb_build_object('facility', _to_name, 'movement_ref', _mov.ref)
  );

  RETURN _mov.id;
END $$;

-- ---------- 6. Reversal (Manager or System Admin; latest movement only; append-only) ----------
CREATE OR REPLACE FUNCTION public.movement_reverse(
  _movement_id uuid,
  _expected_version integer,
  _reason text,
  _source public.movement_source DEFAULT 'web',
  _client_txn_id text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_label text;
  _orig public.movements%ROWTYPE;
  _old public.vehicles%ROWTYPE;
  _latest_id uuid;
  _existing uuid;
  _handover public.movements%ROWTYPE;
  _prev_status public.operational_status;
  _next_status public.operational_status;
  _next_owner text;
  _next_facility uuid;
  _next_cust_name text;
  _next_cust_phone text;
  _mov public.movements%ROWTYPE;
  _txn text := nullif(btrim(coalesce(_client_txn_id, '')), '');
  _reason_clean text := btrim(coalesce(_reason, ''));
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _txn IS NOT NULL THEN
    SELECT id INTO _existing FROM public.movements
    WHERE client_txn_id = _txn AND related_movement_id = _movement_id AND movement_type = 'reversal';
    IF FOUND THEN RETURN _existing; END IF;
  END IF;

  SELECT * INTO _orig FROM public.movements WHERE id = _movement_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Movement not found' USING ERRCODE = 'no_data_found';
  END IF;

  SELECT * INTO _old FROM public.vehicles WHERE id = _orig.vehicle_id FOR UPDATE;
  IF NOT FOUND OR NOT (
    public.has_facility_access(_actor, _old.facility_id)
    OR public.has_facility_access(_actor, _orig.facility_id)
  ) THEN
    RAISE EXCEPTION 'Movement not found' USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT (public.can_reverse_movement(_actor, _old.facility_id) OR public.can_reverse_movement(_actor, _orig.facility_id)) THEN
    RAISE EXCEPTION 'Only a Vehicle Manager at this facility or a System Admin can reverse a movement'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were working. Reload to see the latest state, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;

  IF length(_reason_clean) < 3 OR length(_reason_clean) > 300 THEN
    RAISE EXCEPTION 'Enter a reason for reversing this movement' USING ERRCODE = 'check_violation';
  END IF;

  IF _orig.movement_type = 'reversal' THEN
    RAISE EXCEPTION 'A reversal event cannot be reversed' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.movements WHERE related_movement_id = _orig.id AND movement_type = 'reversal'
  ) THEN
    RAISE EXCEPTION 'This movement has already been reversed' USING ERRCODE = 'check_violation';
  END IF;

  SELECT id INTO _latest_id FROM public.movements
  WHERE vehicle_id = _old.id
  ORDER BY occurred_at DESC, recorded_at DESC LIMIT 1;

  IF _latest_id IS DISTINCT FROM _orig.id THEN
    RAISE EXCEPTION 'Only the most recent movement on a vehicle can be reversed without conflicting with later events'
      USING ERRCODE = 'check_violation';
  END IF;

  _next_status := _old.operational_status;
  _next_owner := _old.legal_owner;
  _next_facility := _old.facility_id;
  _next_cust_name := _old.current_custodian_name;
  _next_cust_phone := _old.current_custodian_phone;

  IF _orig.movement_type = 'check_in' THEN
    _next_status := CASE WHEN _orig.from_label = 'Inactive' THEN 'inactive'::public.operational_status ELSE 'registered'::public.operational_status END;
    _next_cust_name := NULL;
    _next_cust_phone := NULL;
  ELSIF _orig.movement_type = 'temporary_handover' THEN
    _next_status := 'in_facility';
    _next_cust_name := NULL;
    _next_cust_phone := NULL;
  ELSIF _orig.movement_type = 'return' THEN
    _next_status := 'in_custody';
    IF _orig.related_movement_id IS NOT NULL THEN
      SELECT * INTO _handover FROM public.movements WHERE id = _orig.related_movement_id;
      _next_cust_name := COALESCE(_handover.custodian_name, _orig.custodian_name, _orig.from_label);
      _next_cust_phone := COALESCE(_handover.custodian_phone, _orig.custodian_phone);
    ELSE
      _next_cust_name := COALESCE(_orig.custodian_name, _orig.from_label);
      _next_cust_phone := _orig.custodian_phone;
    END IF;
  ELSIF _orig.movement_type = 'ownership_transfer' THEN
    _next_owner := COALESCE(_orig.previous_owner, _old.legal_owner);
    SELECT CASE WHEN EXISTS (
      SELECT 1 FROM public.movements
      WHERE vehicle_id = _old.id AND id <> _orig.id AND movement_type IN ('check_in', 'return')
    ) THEN 'in_facility'::public.operational_status ELSE 'registered'::public.operational_status END INTO _prev_status;
    _next_status := _prev_status;
  ELSIF _orig.movement_type = 'facility_transfer' THEN
    _next_facility := _orig.facility_id;
  END IF;

  _actor_label := public.actor_name(_actor);

  UPDATE public.vehicles SET
    operational_status = _next_status,
    legal_owner = _next_owner,
    facility_id = _next_facility,
    current_custodian_name = _next_cust_name,
    current_custodian_phone = _next_cust_phone,
    version = _old.version + 1
  WHERE id = _old.id;

  INSERT INTO public.movements (
    vehicle_id, movement_type, facility_id, destination_facility_id, from_label, to_label,
    previous_owner, new_owner, reason, related_movement_id, actor_id, actor_name, source, client_txn_id
  )
  VALUES (
    _old.id, 'reversal', _next_facility,
    CASE WHEN _orig.movement_type = 'facility_transfer' THEN _old.facility_id ELSE NULL END,
    _orig.to_label, _orig.from_label,
    CASE WHEN _orig.movement_type = 'ownership_transfer' THEN _old.legal_owner ELSE NULL END,
    CASE WHEN _orig.movement_type = 'ownership_transfer' THEN _next_owner ELSE NULL END,
    _reason_clean, _orig.id, _actor, _actor_label, _source, _txn
  )
  RETURNING * INTO _mov;

  INSERT INTO public.audit_events (
    actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data
  )
  VALUES (
    _actor, _actor_label, 'Movement reversed', 'movement', _mov.id, _old.registration_number, _next_facility, _reason_clean,
    jsonb_build_object(
      'reversed_ref', _orig.ref, 'operational_status', _old.operational_status,
      'legal_owner', _old.legal_owner, 'current_custodian_name', _old.current_custodian_name
    ),
    jsonb_build_object(
      'movement_ref', _mov.ref, 'operational_status', _next_status,
      'legal_owner', _next_owner, 'current_custodian_name', _next_cust_name
    )
  );

  RETURN _mov.id;
END $$;

-- ---------- Function privileges ----------
REVOKE ALL ON FUNCTION public.can_record_movement(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_authorise_ownership_transfer(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_transfer_facility(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_reverse_movement(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.vehicle_has_blocking_maintenance(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_validate_odometer(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.movement_check_in(uuid, integer, integer, text, text, public.movement_source, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_temporary_handover(uuid, integer, text, text, text, integer, text, timestamptz, public.movement_source, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_return(uuid, integer, integer, text, text, public.movement_source, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_ownership_transfer(uuid, integer, text, date, text, integer, text, public.movement_source, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_facility_transfer(uuid, integer, uuid, text, integer, text, public.movement_source, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.movement_reverse(uuid, integer, text, public.movement_source, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.can_record_movement(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_authorise_ownership_transfer(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_transfer_facility(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_reverse_movement(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_has_blocking_maintenance(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_validate_odometer(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.movement_check_in(uuid, integer, integer, text, text, public.movement_source, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_temporary_handover(uuid, integer, text, text, text, integer, text, timestamptz, public.movement_source, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_return(uuid, integer, integer, text, text, public.movement_source, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_ownership_transfer(uuid, integer, text, date, text, integer, text, public.movement_source, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_facility_transfer(uuid, integer, uuid, text, integer, text, public.movement_source, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.movement_reverse(uuid, integer, text, public.movement_source, text) TO authenticated, service_role;