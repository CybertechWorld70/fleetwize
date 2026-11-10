-- Milestone 4: vehicle register writes (register, duplicate check, audited edit).

-- PRD §4 "new/refurbished classification" (optional).
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS classification text CHECK (classification IS NULL OR classification IN ('new', 'refurbished'));

-- PROVISIONAL P-18: Vehicle Admins and Vehicle Managers at the facility, and System Admins, register and edit vehicles.
CREATE OR REPLACE FUNCTION public.can_edit_vehicles(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND (
    public.is_system_admin(_uid)
    OR public.has_facility_role(_uid, _facility, ARRAY['vehicle_admin','vehicle_manager']::public.facility_role[])
  )
$$;

CREATE OR REPLACE FUNCTION public.normalize_registration(_reg text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT upper(regexp_replace(coalesce(_reg, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- Duplicate check before saving. Identifiers are unique across ALL facilities, so a clash with a vehicle
-- outside the caller's scope is reported without revealing that vehicle's details.
CREATE OR REPLACE FUNCTION public.vehicle_check_duplicates(_registration text, _vin text, _exclude uuid DEFAULT NULL)
RETURNS TABLE (field text, vehicle_id uuid, registration_number text, make text, model text, facility_name text, visible boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
  SELECT m.field,
         CASE WHEN m.vis THEN m.id END,
         CASE WHEN m.vis THEN m.reg END,
         CASE WHEN m.vis THEN m.mk END,
         CASE WHEN m.vis THEN m.mdl END,
         CASE WHEN m.vis THEN m.fac END,
         m.vis
  FROM (
    SELECT 'registration_number'::text AS field, v.id, v.registration_number AS reg, v.make AS mk, v.model AS mdl,
           f.name AS fac, public.has_facility_access(_actor, v.facility_id) AS vis
    FROM public.vehicles v JOIN public.facilities f ON f.id = v.facility_id
    WHERE length(public.normalize_registration(_registration)) > 0
      AND public.normalize_registration(v.registration_number) = public.normalize_registration(_registration)
      AND (_exclude IS NULL OR v.id <> _exclude)
    UNION ALL
    SELECT 'vin'::text, v.id, v.registration_number, v.make, v.model, f.name, public.has_facility_access(_actor, v.facility_id)
    FROM public.vehicles v JOIN public.facilities f ON f.id = v.facility_id
    WHERE nullif(btrim(coalesce(_vin, '')), '') IS NOT NULL
      AND v.vin IS NOT NULL AND upper(v.vin) = upper(btrim(_vin))
      AND (_exclude IS NULL OR v.id <> _exclude)
  ) m;
END $$;

-- Shared field validation for register + edit. Raises a readable message on the first problem.
CREATE OR REPLACE FUNCTION public.vehicle_validate_fields(_reg text, _vin text, _make text, _model text, _year integer,
  _odometer integer, _classification text)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF _reg IS NULL OR length(public.normalize_registration(_reg)) < 2 OR length(_reg) > 20 THEN
    RAISE EXCEPTION 'Enter a valid registration number' USING ERRCODE = 'check_violation';
  END IF;
  IF _vin IS NOT NULL AND _vin !~ '^[A-Z0-9]{5,30}$' THEN
    RAISE EXCEPTION 'VIN / chassis number must be 5–30 letters or digits' USING ERRCODE = 'check_violation';
  END IF;
  IF _make IS NULL OR length(_make) = 0 OR length(_make) > 60 THEN
    RAISE EXCEPTION 'Enter the vehicle make' USING ERRCODE = 'check_violation';
  END IF;
  IF _model IS NULL OR length(_model) = 0 OR length(_model) > 60 THEN
    RAISE EXCEPTION 'Enter the vehicle model' USING ERRCODE = 'check_violation';
  END IF;
  IF _year IS NOT NULL AND (_year < 1950 OR _year > extract(year FROM now())::int + 1) THEN
    RAISE EXCEPTION 'Enter a model year between 1950 and next year' USING ERRCODE = 'check_violation';
  END IF;
  IF _odometer IS NOT NULL AND (_odometer < 0 OR _odometer > 5000000) THEN
    RAISE EXCEPTION 'Odometer must be between 0 and 5,000,000 km' USING ERRCODE = 'check_violation';
  END IF;
  IF _classification IS NOT NULL AND _classification NOT IN ('new', 'refurbished') THEN
    RAISE EXCEPTION 'Classification must be New or Refurbished' USING ERRCODE = 'check_violation';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.vehicle_assert_unique(_reg text, _vin text, _exclude uuid)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.vehicles WHERE public.normalize_registration(registration_number) = public.normalize_registration(_reg)
             AND (_exclude IS NULL OR id <> _exclude)) THEN
    RAISE EXCEPTION 'A vehicle with registration % is already registered', upper(_reg) USING ERRCODE = 'unique_violation';
  END IF;
  IF _vin IS NOT NULL AND EXISTS (SELECT 1 FROM public.vehicles WHERE vin IS NOT NULL AND upper(vin) = _vin
             AND (_exclude IS NULL OR id <> _exclude)) THEN
    RAISE EXCEPTION 'A vehicle with VIN / chassis % is already registered', _vin USING ERRCODE = 'unique_violation';
  END IF;
END $$;

-- ---------- Register a vehicle ----------
-- PROVISIONAL P-19: required = registration number, make, model, facility, legal owner. VIN optional but unique.
-- PROVISIONAL P-20: a newly registered vehicle starts as "Registered" until it is checked in (Milestone 5).
CREATE OR REPLACE FUNCTION public.vehicle_register(_data jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _facility uuid := nullif(_data->>'facility_id', '')::uuid;
  _reg text := upper(regexp_replace(btrim(coalesce(_data->>'registration_number', '')), '\s+', ' ', 'g'));
  _vin text := nullif(upper(regexp_replace(coalesce(_data->>'vin', ''), '\s+', '', 'g')), '');
  _make text := btrim(coalesce(_data->>'make', ''));
  _model text := btrim(coalesce(_data->>'model', ''));
  _owner text := btrim(coalesce(_data->>'legal_owner', ''));
  _year integer := nullif(_data->>'year', '')::integer;
  _odo integer := nullif(_data->>'odometer_km', '')::integer;
  _class text := nullif(_data->>'classification', '');
  _fac_name text;
  _row public.vehicles%ROWTYPE;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _facility IS NULL THEN
    RAISE EXCEPTION 'Choose the facility this vehicle belongs to' USING ERRCODE = 'check_violation';
  END IF;
  SELECT name INTO _fac_name FROM public.facilities WHERE id = _facility AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'That facility is not active' USING ERRCODE = 'check_violation'; END IF;
  IF NOT public.can_edit_vehicles(_actor, _facility) THEN
    INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_label, facility_id, outcome, reason)
    VALUES (_actor, public.actor_name(_actor), 'Vehicle registration attempted', 'vehicle', _reg, _facility, 'denied',
            'Role does not allow registering vehicles at this facility');
    RAISE EXCEPTION 'Your role at % does not allow registering vehicles', _fac_name USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM public.vehicle_validate_fields(_reg, _vin, _make, _model, _year, _odo, _class);
  IF length(_owner) = 0 OR length(_owner) > 120 THEN
    RAISE EXCEPTION 'Enter the legal owner' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM public.vehicle_assert_unique(_reg, _vin, NULL);

  BEGIN
    INSERT INTO public.vehicles (registration_number, vin, make, model, year, category, colour, fuel_type, classification,
      odometer_km, facility_id, operational_status, legal_owner, registration_expiry, insurance_expiry, notes, created_by)
    VALUES (_reg, _vin, _make, _model, _year, nullif(btrim(coalesce(_data->>'category', '')), ''),
      nullif(btrim(coalesce(_data->>'colour', '')), ''), nullif(btrim(coalesce(_data->>'fuel_type', '')), ''), _class,
      _odo, _facility, 'registered', _owner, nullif(_data->>'registration_expiry', '')::date,
      nullif(_data->>'insurance_expiry', '')::date, nullif(btrim(coalesce(_data->>'notes', '')), ''), _actor)
    RETURNING * INTO _row;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Another vehicle with this registration or VIN was just saved. Search the register before trying again.'
      USING ERRCODE = 'unique_violation';
  END;

  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, after_data)
  VALUES (_actor, public.actor_name(_actor), 'Vehicle registered', 'vehicle', _row.id, _row.registration_number, _facility,
    jsonb_strip_nulls(jsonb_build_object(
      'registration_number', _row.registration_number, 'vin', _row.vin, 'make', _row.make, 'model', _row.model,
      'year', _row.year, 'category', _row.category, 'colour', _row.colour, 'fuel_type', _row.fuel_type,
      'classification', _row.classification, 'odometer_km', _row.odometer_km, 'legal_owner', _row.legal_owner,
      'facility', _fac_name, 'registration_expiry', _row.registration_expiry, 'insurance_expiry', _row.insurance_expiry)));
  RETURN _row.id;
END $$;

-- ---------- Edit vehicle details ----------
-- PROVISIONAL P-21: only descriptive fields are edited here. Facility, operational status, legal owner and custodian
-- change only through movements (check-in, handover, return, ownership/facility transfer) so history stays truthful (BL-06/BL-09).
-- Changing the registration number or VIN, or lowering the odometer, needs a reason.
-- Optimistic concurrency (BL-10): the caller sends the version it loaded; a stale version is rejected.
CREATE OR REPLACE FUNCTION public.vehicle_update(_vehicle uuid, _expected_version integer, _changes jsonb, _reason text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _actor uuid := auth.uid();
  _old public.vehicles%ROWTYPE;
  _new public.vehicles%ROWTYPE;
  _allowed text[] := ARRAY['registration_number','vin','make','model','year','category','colour','fuel_type',
    'classification','odometer_km','registration_expiry','insurance_expiry','notes'];
  _key text;
  _before jsonb := '{}'::jsonb;
  _after jsonb := '{}'::jsonb;
  _reason_clean text := nullif(btrim(coalesce(_reason, '')), '');
  _needs_reason boolean := false;
BEGIN
  IF _actor IS NULL OR NOT public.is_active_user(_actor) THEN
    RAISE EXCEPTION 'Sign in with an active account first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO _old FROM public.vehicles WHERE id = _vehicle FOR UPDATE;
  IF NOT FOUND OR NOT public.has_facility_access(_actor, _old.facility_id) THEN
    RAISE EXCEPTION 'Vehicle not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT public.can_edit_vehicles(_actor, _old.facility_id) THEN
    INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, outcome, reason)
    VALUES (_actor, public.actor_name(_actor), 'Vehicle edit attempted', 'vehicle', _old.id, _old.registration_number,
            _old.facility_id, 'denied', 'Role does not allow editing vehicles at this facility');
    RAISE EXCEPTION 'Your role does not allow editing vehicles at this facility' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _old.version <> _expected_version THEN
    RAISE EXCEPTION 'Someone else updated this vehicle while you were editing. Reload to see the latest details, then try again.'
      USING ERRCODE = 'serialization_failure';
  END IF;
  FOR _key IN SELECT jsonb_object_keys(coalesce(_changes, '{}'::jsonb)) LOOP
    IF NOT _key = ANY(_allowed) THEN
      RAISE EXCEPTION 'The field "%" cannot be edited here', _key USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;

  _new := _old;
  IF _changes ? 'registration_number' THEN
    _new.registration_number := upper(regexp_replace(btrim(coalesce(_changes->>'registration_number', '')), '\s+', ' ', 'g'));
  END IF;
  IF _changes ? 'vin' THEN _new.vin := nullif(upper(regexp_replace(coalesce(_changes->>'vin', ''), '\s+', '', 'g')), ''); END IF;
  IF _changes ? 'make' THEN _new.make := btrim(coalesce(_changes->>'make', '')); END IF;
  IF _changes ? 'model' THEN _new.model := btrim(coalesce(_changes->>'model', '')); END IF;
  IF _changes ? 'year' THEN _new.year := nullif(_changes->>'year', '')::integer; END IF;
  IF _changes ? 'category' THEN _new.category := nullif(btrim(coalesce(_changes->>'category', '')), ''); END IF;
  IF _changes ? 'colour' THEN _new.colour := nullif(btrim(coalesce(_changes->>'colour', '')), ''); END IF;
  IF _changes ? 'fuel_type' THEN _new.fuel_type := nullif(btrim(coalesce(_changes->>'fuel_type', '')), ''); END IF;
  IF _changes ? 'classification' THEN _new.classification := nullif(_changes->>'classification', ''); END IF;
  IF _changes ? 'odometer_km' THEN _new.odometer_km := nullif(_changes->>'odometer_km', '')::integer; END IF;
  IF _changes ? 'registration_expiry' THEN _new.registration_expiry := nullif(_changes->>'registration_expiry', '')::date; END IF;
  IF _changes ? 'insurance_expiry' THEN _new.insurance_expiry := nullif(_changes->>'insurance_expiry', '')::date; END IF;
  IF _changes ? 'notes' THEN _new.notes := nullif(btrim(coalesce(_changes->>'notes', '')), ''); END IF;

  PERFORM public.vehicle_validate_fields(_new.registration_number, _new.vin, _new.make, _new.model, _new.year,
    _new.odometer_km, _new.classification);

  -- Collect changed fields only.
  FOREACH _key IN ARRAY _allowed LOOP
    IF (to_jsonb(_old)->_key) IS DISTINCT FROM (to_jsonb(_new)->_key) THEN
      _before := _before || jsonb_build_object(_key, to_jsonb(_old)->_key);
      _after := _after || jsonb_build_object(_key, to_jsonb(_new)->_key);
    END IF;
  END LOOP;
  IF _after = '{}'::jsonb THEN
    RETURN _old.version;
  END IF;

  IF public.normalize_registration(_new.registration_number) <> public.normalize_registration(_old.registration_number)
     OR _new.vin IS DISTINCT FROM _old.vin
     OR (_old.odometer_km IS NOT NULL AND (_new.odometer_km IS NULL OR _new.odometer_km < _old.odometer_km)) THEN
    _needs_reason := true;
  END IF;
  IF _needs_reason AND (_reason_clean IS NULL OR length(_reason_clean) < 3) THEN
    RAISE EXCEPTION 'Give a reason for changing the registration number, VIN or lowering the odometer'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM public.vehicle_assert_unique(_new.registration_number, _new.vin, _old.id);

  BEGIN
    UPDATE public.vehicles SET
      registration_number = _new.registration_number, vin = _new.vin, make = _new.make, model = _new.model,
      year = _new.year, category = _new.category, colour = _new.colour, fuel_type = _new.fuel_type,
      classification = _new.classification, odometer_km = _new.odometer_km,
      registration_expiry = _new.registration_expiry, insurance_expiry = _new.insurance_expiry, notes = _new.notes,
      version = _old.version + 1
    WHERE id = _old.id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Another vehicle already uses this registration or VIN' USING ERRCODE = 'unique_violation';
  END;

  INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, facility_id, reason, before_data, after_data)
  VALUES (_actor, public.actor_name(_actor), 'Vehicle details edited', 'vehicle', _old.id, _new.registration_number,
          _old.facility_id, _reason_clean, _before, _after);
  RETURN _old.version + 1;
END $$;

REVOKE ALL ON FUNCTION public.can_edit_vehicles(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.normalize_registration(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.vehicle_check_duplicates(text, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.vehicle_validate_fields(text, text, text, text, integer, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vehicle_assert_unique(text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vehicle_register(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.vehicle_update(uuid, integer, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_vehicles(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.normalize_registration(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_check_duplicates(text, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_validate_fields(text, text, text, text, integer, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_assert_unique(text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_register(jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.vehicle_update(uuid, integer, jsonb, text) TO authenticated, service_role;
