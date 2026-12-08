ALTER TABLE public.movements ADD COLUMN before_state jsonb, ADD COLUMN after_state jsonb;
CREATE OR REPLACE FUNCTION public.can_transfer_facility(_uid uuid, _facility uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.can_authorise_ownership_transfer(_uid,_facility) $$;
CREATE OR REPLACE FUNCTION public.movement_capture_vehicle_state() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN PERFORM set_config('fleetwize.movement_before',to_jsonb(OLD)::text,true); RETURN NEW; END $$;
CREATE TRIGGER movement_vehicle_snapshot BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.movement_capture_vehicle_state();
CREATE OR REPLACE FUNCTION public.movement_attach_snapshot() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _before jsonb; BEGIN _before:=nullif(current_setting('fleetwize.movement_before',true),'')::jsonb; IF _before->>'id'=NEW.vehicle_id::text THEN NEW.before_state:=_before; SELECT to_jsonb(v) INTO NEW.after_state FROM public.vehicles v WHERE id=NEW.vehicle_id; END IF; RETURN NEW; END $$;
CREATE TRIGGER movement_snapshot BEFORE INSERT ON public.movements FOR EACH ROW EXECUTE FUNCTION public.movement_attach_snapshot();
REVOKE ALL ON FUNCTION public.movement_capture_vehicle_state(), public.movement_attach_snapshot() FROM PUBLIC,anon,authenticated;
DO $repair$ DECLARE r record; d text; BEGIN FOR r IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('movement_check_in','movement_temporary_handover','movement_return','movement_ownership_transfer','movement_facility_transfer','movement_reverse') LOOP
 d:=pg_get_functiondef(r.oid);
 d:=replace(d,'IF _txn IS NOT NULL THEN','IF _txn IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(_txn, 0));');
 d:=replace(d,'WHERE client_txn_id = _txn AND','WHERE client_txn_id = _txn AND actor_id = _actor AND (public.has_facility_access(_actor, facility_id) OR public.has_facility_access(_actor, destination_facility_id)) AND');
 d:=replace(d,'_old.version <> _expected_version','_old.version IS DISTINCT FROM _expected_version');
 IF d LIKE '%_orig.movement_type%' THEN
 d:=replace(d,'  _actor_label := public.actor_name(_actor);', $patch$
  IF _orig.before_state IS NULL OR _orig.after_state IS NULL THEN RAISE EXCEPTION 'This historical movement has no reliable state snapshot and cannot be reversed safely' USING ERRCODE='check_violation'; END IF;
  _next_status := (_orig.before_state->>'operational_status')::public.operational_status;
  _next_owner := _orig.before_state->>'legal_owner';
  _next_facility := (_orig.before_state->>'facility_id')::uuid;
  _next_cust_name := _orig.before_state->>'current_custodian_name';
  _next_cust_phone := _orig.before_state->>'current_custodian_phone';
  IF _next_status='in_custody' AND public.vehicle_has_blocking_maintenance(_old.id) THEN RAISE EXCEPTION 'Cannot restore temporary custody while blocking maintenance is open' USING ERRCODE='check_violation'; END IF;
  _actor_label := public.actor_name(_actor);$patch$);
 END IF;
 EXECUTE d;
 END LOOP; END $repair$;
CREATE OR REPLACE FUNCTION public.movement_destinations(_source_facility uuid) RETURNS TABLE(id uuid,name text,code text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT coalesce(public.can_transfer_facility(auth.uid(),_source_facility),false) THEN RAISE EXCEPTION 'You cannot authorise facility transfers here' USING ERRCODE='insufficient_privilege'; END IF; RETURN QUERY SELECT f.id,f.name,f.code FROM public.facilities f WHERE f.active AND f.id<>_source_facility ORDER BY f.name; END $$;
REVOKE ALL ON FUNCTION public.movement_destinations(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.movement_destinations(uuid) TO authenticated,service_role;