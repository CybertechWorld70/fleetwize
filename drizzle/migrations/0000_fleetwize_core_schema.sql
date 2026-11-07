-- =========================================================
-- Fleetwize core schema (Milestone 2)
-- Facility-scoped access; System Admin is a global role.
-- All business writes go through SECURITY DEFINER functions (added per milestone);
-- clients get SELECT only, scoped by facility.
-- =========================================================

-- ---------- Enums ----------
CREATE TYPE public.app_role AS ENUM ('system_admin');
CREATE TYPE public.facility_role AS ENUM ('vehicle_analyst', 'vehicle_admin', 'vehicle_manager');
CREATE TYPE public.account_status AS ENUM ('active', 'invited', 'deactivated');
CREATE TYPE public.operational_status AS ENUM ('registered', 'in_facility', 'in_custody', 'ownership_transferred', 'inactive');
CREATE TYPE public.movement_type AS ENUM ('check_in', 'temporary_handover', 'return', 'ownership_transfer', 'facility_transfer', 'reversal');
CREATE TYPE public.movement_source AS ENUM ('web', 'field', 'offline_sync', 'seed');
CREATE TYPE public.maintenance_status AS ENUM ('reported', 'scheduled', 'in_progress', 'completed', 'closed', 'cancelled');
CREATE TYPE public.maintenance_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.audit_outcome AS ENUM ('success', 'denied', 'failed');
CREATE TYPE public.attachment_entity AS ENUM ('vehicle', 'movement', 'maintenance');

-- ---------- Shared helpers ----------
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.block_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION '% records are append-only and cannot be %d', TG_TABLE_NAME, lower(TG_OP)
    USING ERRCODE = 'insufficient_privilege';
END $$;

-- ---------- Profiles ----------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text,
  status public.account_status NOT NULL DEFAULT 'active',
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- Global roles (System Admin) ----------
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ---------- Facilities ----------
CREATE TABLE public.facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text,
  location text,
  timezone text NOT NULL DEFAULT 'Africa/Lagos',
  capacity integer CHECK (capacity IS NULL OR capacity >= 0),
  active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.facilities TO authenticated;
GRANT ALL ON public.facilities TO service_role;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER facilities_touch BEFORE UPDATE ON public.facilities
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- User ↔ facility assignments (role per facility) ----------
CREATE TABLE public.user_facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  role public.facility_role NOT NULL,
  active boolean NOT NULL DEFAULT true,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, facility_id)
);
CREATE INDEX user_facilities_facility_idx ON public.user_facilities (facility_id);
GRANT SELECT ON public.user_facilities TO authenticated;
GRANT ALL ON public.user_facilities TO service_role;
ALTER TABLE public.user_facilities ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER user_facilities_touch BEFORE UPDATE ON public.user_facilities
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------- Access-check functions (SECURITY DEFINER, avoid RLS recursion) ----------
CREATE OR REPLACE FUNCTION public.is_active_user(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid AND status = 'active')
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_system_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user(_uid) AND public.has_role(_uid, 'system_admin')
$$;

CREATE OR REPLACE FUNCTION public.facility_role_of(_uid uuid, _facility uuid)
RETURNS public.facility_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT uf.role FROM public.user_facilities uf
  JOIN public.facilities f ON f.id = uf.facility_id
  WHERE uf.user_id = _uid AND uf.facility_id = _facility AND uf.active AND f.active
    AND public.is_active_user(_uid)
$$;

CREATE OR REPLACE FUNCTION public.has_facility_access(_uid uuid, _facility uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_system_admin(_uid) OR public.facility_role_of(_uid, _facility) IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION public.has_facility_role(_uid uuid, _facility uuid, _roles public.facility_role[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.facility_role_of(_uid, _facility) = ANY (_roles)
$$;

-- Viewer manages/administers at least one facility the target user is assigned to.
CREATE OR REPLACE FUNCTION public.can_view_user(_viewer uuid, _target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _viewer = _target
    OR public.is_system_admin(_viewer)
    OR EXISTS (
      SELECT 1 FROM public.user_facilities t
      WHERE t.user_id = _target
        AND public.has_facility_role(_viewer, t.facility_id, ARRAY['vehicle_manager','vehicle_admin']::public.facility_role[])
    )
$$;

-- ---------- Policies: identity & facilities ----------
CREATE POLICY "Profiles visible to self, admins and facility managers"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.can_view_user(auth.uid(), id));
CREATE POLICY "Users update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Users may only edit name/phone on their own profile; status/email changes need System Admin or the backend.
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_system_admin(auth.uid()) THEN
    IF NEW.status IS DISTINCT FROM OLD.status OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Only an administrator can change account status or email'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

CREATE POLICY "Users see their own global roles; admins see all"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_system_admin(auth.uid()));

CREATE POLICY "Facilities visible to assigned users and admins"
  ON public.facilities FOR SELECT TO authenticated
  USING (public.has_facility_access(auth.uid(), id) OR public.is_system_admin(auth.uid()));

CREATE POLICY "Assignments visible to self, facility managers/admins, system admins"
  ON public.user_facilities FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_system_admin(auth.uid())
    OR public.has_facility_role(auth.uid(), facility_id, ARRAY['vehicle_manager','vehicle_admin']::public.facility_role[])
  );

-- ---------- Vehicles ----------
CREATE SEQUENCE public.vehicle_ref_seq START 1000;
CREATE TABLE public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  internal_ref text NOT NULL UNIQUE DEFAULT ('VH-' || nextval('public.vehicle_ref_seq')),
  registration_number text NOT NULL,
  vin text,
  make text NOT NULL,
  model text NOT NULL,
  year integer CHECK (year IS NULL OR (year BETWEEN 1950 AND 2100)),
  category text,
  colour text,
  fuel_type text,
  odometer_km integer CHECK (odometer_km IS NULL OR odometer_km >= 0),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  operational_status public.operational_status NOT NULL DEFAULT 'registered',
  legal_owner text NOT NULL,
  current_custodian_name text,
  current_custodian_phone text,
  registration_expiry date,
  insurance_expiry date,
  notes text,
  version integer NOT NULL DEFAULT 1,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX vehicles_registration_uq ON public.vehicles (upper(regexp_replace(registration_number, '[^A-Za-z0-9]', '', 'g')));
CREATE UNIQUE INDEX vehicles_vin_uq ON public.vehicles (upper(vin)) WHERE vin IS NOT NULL;
CREATE INDEX vehicles_facility_status_idx ON public.vehicles (facility_id, operational_status);
GRANT SELECT ON public.vehicles TO authenticated;
GRANT ALL ON public.vehicles TO service_role;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER vehicles_touch BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE POLICY "Vehicles visible within facility scope"
  ON public.vehicles FOR SELECT TO authenticated
  USING (public.has_facility_access(auth.uid(), facility_id));

-- ---------- Movements (append-only) ----------
CREATE SEQUENCE public.movement_ref_seq START 1;
CREATE TABLE public.movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text NOT NULL UNIQUE DEFAULT ('MOV-' || lpad(nextval('public.movement_ref_seq')::text, 5, '0')),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  movement_type public.movement_type NOT NULL,
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  destination_facility_id uuid REFERENCES public.facilities(id) ON DELETE RESTRICT,
  from_label text NOT NULL,
  to_label text NOT NULL,
  custodian_name text,
  custodian_phone text,
  previous_owner text,
  new_owner text,
  effective_date date,
  reason text,
  odometer_km integer CHECK (odometer_km IS NULL OR odometer_km >= 0),
  condition_note text,
  expected_return_at timestamptz,
  related_movement_id uuid REFERENCES public.movements(id) ON DELETE RESTRICT,
  actor_id uuid,
  actor_name text NOT NULL,
  source public.movement_source NOT NULL DEFAULT 'web',
  client_txn_id text UNIQUE,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX movements_vehicle_idx ON public.movements (vehicle_id, occurred_at DESC);
CREATE INDEX movements_facility_idx ON public.movements (facility_id, occurred_at DESC);
CREATE INDEX movements_dest_idx ON public.movements (destination_facility_id) WHERE destination_facility_id IS NOT NULL;
GRANT SELECT ON public.movements TO authenticated;
GRANT ALL ON public.movements TO service_role;
ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER movements_append_only BEFORE UPDATE OR DELETE ON public.movements
  FOR EACH ROW EXECUTE FUNCTION public.block_mutation();
CREATE POLICY "Movements visible within facility scope"
  ON public.movements FOR SELECT TO authenticated
  USING (
    public.has_facility_access(auth.uid(), facility_id)
    OR (destination_facility_id IS NOT NULL AND public.has_facility_access(auth.uid(), destination_facility_id))
  );

-- ---------- Maintenance work orders ----------
CREATE SEQUENCE public.work_order_ref_seq START 1;
CREATE TABLE public.maintenance_work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text NOT NULL UNIQUE DEFAULT ('WO-' || lpad(nextval('public.work_order_ref_seq')::text, 5, '0')),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'Corrective',
  priority public.maintenance_priority NOT NULL DEFAULT 'medium',
  status public.maintenance_status NOT NULL DEFAULT 'reported',
  blocks_availability boolean NOT NULL DEFAULT false,
  reported_by_id uuid,
  reported_by_name text NOT NULL,
  assignee_name text,
  vendor text,
  estimated_cost numeric(14,2) CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  actual_cost numeric(14,2) CHECK (actual_cost IS NULL OR actual_cost >= 0),
  currency text NOT NULL DEFAULT 'NGN',
  odometer_km integer CHECK (odometer_km IS NULL OR odometer_km >= 0),
  reported_at timestamptz NOT NULL DEFAULT now(),
  scheduled_for date,
  due_date date,
  started_at timestamptz,
  completed_at timestamptz,
  completed_by_name text,
  completion_notes text,
  closed_at timestamptz,
  cancelled_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mwo_vehicle_idx ON public.maintenance_work_orders (vehicle_id);
CREATE INDEX mwo_facility_status_idx ON public.maintenance_work_orders (facility_id, status);
GRANT SELECT ON public.maintenance_work_orders TO authenticated;
GRANT ALL ON public.maintenance_work_orders TO service_role;
ALTER TABLE public.maintenance_work_orders ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER mwo_touch BEFORE UPDATE ON public.maintenance_work_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- PROVISIONAL P-03: open High/Critical work blocks temporary handover. Default the flag from priority.
CREATE OR REPLACE FUNCTION public.default_blocks_availability()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.priority IS DISTINCT FROM OLD.priority THEN
    NEW.blocks_availability := NEW.priority IN ('high', 'critical');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER mwo_default_blocking BEFORE INSERT OR UPDATE OF priority ON public.maintenance_work_orders
  FOR EACH ROW EXECUTE FUNCTION public.default_blocks_availability();

-- Approved lifecycle D-004: Reported → Scheduled → In progress → Completed → Closed; Cancelled before completion.
CREATE OR REPLACE FUNCTION public.maintenance_transition_allowed(_from public.maintenance_status, _to public.maintenance_status)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT (_from, _to) IN (
    ('reported'::public.maintenance_status, 'scheduled'::public.maintenance_status),
    ('reported', 'cancelled'),
    ('scheduled', 'in_progress'),
    ('scheduled', 'cancelled'),
    ('in_progress', 'completed'),
    ('in_progress', 'cancelled'),
    ('completed', 'closed')
  )
$$;

CREATE OR REPLACE FUNCTION public.enforce_maintenance_lifecycle()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT public.maintenance_transition_allowed(OLD.status, NEW.status) THEN
    RAISE EXCEPTION 'Maintenance cannot move from % to %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER mwo_lifecycle BEFORE UPDATE OF status ON public.maintenance_work_orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_maintenance_lifecycle();

CREATE POLICY "Work orders visible within facility scope"
  ON public.maintenance_work_orders FOR SELECT TO authenticated
  USING (public.has_facility_access(auth.uid(), facility_id));

-- ---------- Maintenance activity (append-only) ----------
CREATE TABLE public.maintenance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_order_id uuid NOT NULL REFERENCES public.maintenance_work_orders(id) ON DELETE RESTRICT,
  from_status public.maintenance_status,
  to_status public.maintenance_status,
  note text,
  actor_id uuid,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_events_wo_idx ON public.maintenance_events (work_order_id, created_at);
GRANT SELECT ON public.maintenance_events TO authenticated;
GRANT ALL ON public.maintenance_events TO service_role;
ALTER TABLE public.maintenance_events ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER maintenance_events_append_only BEFORE UPDATE OR DELETE ON public.maintenance_events
  FOR EACH ROW EXECUTE FUNCTION public.block_mutation();
CREATE POLICY "Maintenance activity visible within facility scope"
  ON public.maintenance_events FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.maintenance_work_orders w
    WHERE w.id = work_order_id AND public.has_facility_access(auth.uid(), w.facility_id)
  ));

-- ---------- Attachments (metadata; files live in private storage) ----------
CREATE TABLE public.attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type public.attachment_entity NOT NULL,
  entity_id uuid NOT NULL,
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  uploaded_by uuid,
  uploaded_by_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_entity_idx ON public.attachments (entity_type, entity_id);
GRANT SELECT ON public.attachments TO authenticated;
GRANT ALL ON public.attachments TO service_role;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Attachments visible within facility scope"
  ON public.attachments FOR SELECT TO authenticated
  USING (public.has_facility_access(auth.uid(), facility_id));

-- ---------- Audit events (append-only) ----------
CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_name text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  entity_label text,
  facility_id uuid REFERENCES public.facilities(id) ON DELETE RESTRICT,
  outcome public.audit_outcome NOT NULL DEFAULT 'success',
  reason text,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_facility_idx ON public.audit_events (facility_id, created_at DESC);
CREATE INDEX audit_events_entity_idx ON public.audit_events (entity_type, entity_id);
GRANT SELECT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION public.block_mutation();
-- PROVISIONAL: audit log readable by Vehicle Managers/Admins at the facility and System Admins.
CREATE POLICY "Audit visible to facility managers/admins and system admins"
  ON public.audit_events FOR SELECT TO authenticated
  USING (
    public.is_system_admin(auth.uid())
    OR (facility_id IS NOT NULL AND public.has_facility_role(auth.uid(), facility_id, ARRAY['vehicle_manager','vehicle_admin']::public.facility_role[]))
  );

-- ---------- New user → profile; first account bootstraps System Admin (PROVISIONAL P-11) ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _name text := COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NULLIF(NEW.raw_user_meta_data->>'name', ''), split_part(NEW.email, '@', 1));
BEGIN
  INSERT INTO public.profiles (id, full_name, email) VALUES (NEW.id, _name, COALESCE(NEW.email, ''))
  ON CONFLICT (id) DO NOTHING;

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'system_admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'system_admin');
    INSERT INTO public.audit_events (actor_id, actor_name, action, entity_type, entity_id, entity_label, metadata)
    VALUES (NEW.id, _name, 'System Admin bootstrapped', 'user', NEW.id, _name, jsonb_build_object('rule', 'first account becomes System Admin'));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- Health check (public, no data exposed) ----------
CREATE OR REPLACE FUNCTION public.health_check()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('database', 'ok', 'checked_at', now())
$$;
REVOKE ALL ON FUNCTION public.health_check() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.health_check() TO anon, authenticated, service_role;
