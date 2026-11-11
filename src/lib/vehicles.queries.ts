import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { MaintenanceStatus, MovementType, OperationalStatus, Priority } from "./domain";
import { isMaintenanceOpen } from "./domain";
import { normalizeVin, type VehicleFormValues } from "./vehicles";

/* ---------- Register list ---------- */

export interface VehicleListItem {
  id: string;
  internalRef: string;
  registration: string;
  vin: string | null;
  make: string;
  model: string;
  year: number | null;
  category: string | null;
  facilityId: string;
  facilityName: string;
  status: OperationalStatus;
  legalOwner: string;
  custodian: string | null;
  openMaintenance: { status: MaintenanceStatus; priority: Priority; blocks: boolean } | null;
  lastMovementAt: string | null;
}

const MAINT_ORDER: MaintenanceStatus[] = ["in_progress", "scheduled", "reported", "completed"];

export const vehiclesQueryOptions = queryOptions({
  queryKey: ["vehicles"],
  queryFn: async (): Promise<VehicleListItem[]> => {
    const { data, error } = await supabase
      .from("vehicles")
      .select(
        "id, internal_ref, registration_number, vin, make, model, year, category, facility_id, operational_status, legal_owner, current_custodian_name, facilities(name), maintenance_work_orders(status, priority, blocks_availability), movements(occurred_at)",
      )
      .order("registration_number")
      .order("occurred_at", { referencedTable: "movements", ascending: false })
      .limit(1, { referencedTable: "movements" });
    if (error) throw error;
    return (data ?? []).map((v) => {
      const open = (v.maintenance_work_orders ?? [])
        .filter((w) => isMaintenanceOpen(w.status))
        .sort((a, b) => MAINT_ORDER.indexOf(a.status) - MAINT_ORDER.indexOf(b.status));
      const first = open[0];
      return {
        id: v.id,
        internalRef: v.internal_ref,
        registration: v.registration_number,
        vin: v.vin,
        make: v.make,
        model: v.model,
        year: v.year,
        category: v.category,
        facilityId: v.facility_id,
        facilityName: v.facilities?.name ?? "Facility",
        status: v.operational_status,
        legalOwner: v.legal_owner,
        custodian: v.current_custodian_name,
        openMaintenance: first
          ? { status: first.status, priority: first.priority, blocks: open.some((w) => w.blocks_availability) }
          : null,
        lastMovementAt: v.movements?.[0]?.occurred_at ?? null,
      };
    });
  },
});

/* ---------- Vehicle profile ---------- */

export interface VehicleRecord {
  id: string;
  internalRef: string;
  version: number;
  facilityId: string;
  facilityName: string;
  facilityCode: string;
  status: OperationalStatus;
  legalOwner: string;
  custodianName: string | null;
  custodianPhone: string | null;
  createdAt: string;
  updatedAt: string;
  form: VehicleFormValues;
}

export interface VehicleMovement {
  id: string;
  ref: string;
  type: MovementType;
  fromLabel: string;
  toLabel: string;
  custodianName: string | null;
  previousOwner: string | null;
  newOwner: string | null;
  reason: string | null;
  odometerKm: number | null;
  actorName: string;
  source: string;
  occurredAt: string;
  relatedMovementId: string | null;
}

export interface VehicleWorkOrder {
  id: string;
  ref: string;
  title: string;
  category: string;
  priority: Priority;
  status: MaintenanceStatus;
  blocks: boolean;
  reportedAt: string;
  dueDate: string | null;
  completedAt: string | null;
  vendor: string | null;
}

export interface VehicleAuditEntry {
  id: string;
  action: string;
  actorName: string;
  outcome: "success" | "denied" | "failed";
  reason: string | null;
  createdAt: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface VehicleDetail {
  vehicle: VehicleRecord;
  movements: VehicleMovement[];
  workOrders: VehicleWorkOrder[];
  audit: VehicleAuditEntry[];
}

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export const vehicleDetailQueryOptions = (vehicleId: string) =>
  queryOptions({
    queryKey: ["vehicles", vehicleId],
    queryFn: async (): Promise<VehicleDetail | null> => {
      const [vRes, mRes, wRes] = await Promise.all([
        supabase.from("vehicles").select("*, facilities(name, code)").eq("id", vehicleId).maybeSingle(),
        supabase
          .from("movements")
          .select(
            "id, ref, movement_type, from_label, to_label, custodian_name, previous_owner, new_owner, reason, odometer_km, actor_name, source, occurred_at, related_movement_id",
          )
          .eq("vehicle_id", vehicleId)
          .order("occurred_at", { ascending: false })
          .limit(200),
        supabase
          .from("maintenance_work_orders")
          .select("id, ref, title, category, priority, status, blocks_availability, reported_at, due_date, completed_at, vendor")
          .eq("vehicle_id", vehicleId)
          .order("reported_at", { ascending: false }),
      ]);
      if (vRes.error) throw vRes.error;
      if (mRes.error) throw mRes.error;
      if (wRes.error) throw wRes.error;
      const v = vRes.data;
      if (!v) return null;

      const movements: VehicleMovement[] = (mRes.data ?? []).map((m) => ({
        id: m.id,
        ref: m.ref,
        type: m.movement_type,
        fromLabel: m.from_label,
        toLabel: m.to_label,
        custodianName: m.custodian_name,
        previousOwner: m.previous_owner,
        newOwner: m.new_owner,
        reason: m.reason,
        odometerKm: m.odometer_km,
        actorName: m.actor_name,
        source: m.source,
        occurredAt: m.occurred_at,
        relatedMovementId: m.related_movement_id,
      }));

      // Audit entries are only returned to roles allowed to see them (policy P-12); others get none.
      const ids = movements.map((m) => m.id);
      const filter =
        `and(entity_type.eq.vehicle,entity_id.eq.${vehicleId})` +
        (ids.length ? `,and(entity_type.eq.movement,entity_id.in.(${ids.join(",")}))` : "");
      const aRes = await supabase
        .from("audit_events")
        .select("id, action, actor_name, outcome, reason, created_at, before_data, after_data")
        .or(filter)
        .order("created_at", { ascending: false })
        .limit(100);
      if (aRes.error) throw aRes.error;

      const record: VehicleRecord = {
        id: v.id,
        internalRef: v.internal_ref,
        version: v.version,
        facilityId: v.facility_id,
        facilityName: v.facilities?.name ?? "Facility",
        facilityCode: v.facilities?.code ?? "",
        status: v.operational_status,
        legalOwner: v.legal_owner,
        custodianName: v.current_custodian_name,
        custodianPhone: v.current_custodian_phone,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
        form: {
          registration_number: v.registration_number,
          vin: str(v.vin),
          make: v.make,
          model: v.model,
          year: str(v.year),
          category: str(v.category),
          colour: str(v.colour),
          fuel_type: str(v.fuel_type),
          classification: str(v.classification),
          odometer_km: str(v.odometer_km),
          legal_owner: v.legal_owner,
          facility_id: v.facility_id,
          registration_expiry: str(v.registration_expiry),
          insurance_expiry: str(v.insurance_expiry),
          notes: str(v.notes),
        },
      };

      return {
        vehicle: record,
        movements,
        workOrders: (wRes.data ?? []).map(
          (w): VehicleWorkOrder => ({
            id: w.id,
            ref: w.ref,
            title: w.title,
            category: w.category,
            priority: w.priority,
            status: w.status,
            blocks: w.blocks_availability,
            reportedAt: w.reported_at,
            dueDate: w.due_date,
            completedAt: w.completed_at,
            vendor: w.vendor,
          }),
        ),
        audit: (aRes.data ?? []).map(
          (a): VehicleAuditEntry => ({
            id: a.id,
            action: a.action,
            actorName: a.actor_name,
            outcome: a.outcome,
            reason: a.reason,
            createdAt: a.created_at,
            before: a.before_data as Record<string, unknown> | null,
            after: a.after_data as Record<string, unknown> | null,
          }),
        ),
      };
    },
  });



/* ---------- Writes (database functions re-check permission, state and duplicates) ---------- */

export interface DuplicateMatch {
  field: "registration_number" | "vin";
  vehicleId: string | null;
  registration: string | null;
  makeModel: string | null;
  facilityName: string | null;
  visible: boolean;
}

export async function checkDuplicates(registration: string, vin: string, excludeId?: string): Promise<DuplicateMatch[]> {
  const args: { _registration: string; _vin: string; _exclude?: string } = {
    _registration: registration,
    _vin: normalizeVin(vin),
  };
  if (excludeId) args._exclude = excludeId;
  const { data, error } = await supabase.rpc("vehicle_check_duplicates", args);
  if (error) throw new Error(error.message);
  return (data ?? []).map((d) => ({
    field: d.field === "vin" ? "vin" : "registration_number",
    vehicleId: d.vehicle_id,
    registration: d.registration_number,
    makeModel: d.make ? `${d.make} ${d.model ?? ""}`.trim() : null,
    facilityName: d.facility_name,
    visible: d.visible,
  }));
}

export async function registerVehicle(values: VehicleFormValues): Promise<string> {
  const { data, error } = await supabase.rpc("vehicle_register", { _data: { ...values } });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateVehicle(args: {
  vehicleId: string;
  expectedVersion: number;
  changes: Record<string, string | number | null>;
  reason?: string;
}): Promise<number> {
  const params: { _vehicle: string; _expected_version: number; _changes: Record<string, string | number | null>; _reason?: string } = {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    _changes: args.changes,
  };
  if (args.reason) params._reason = args.reason;
  const { data, error } = await supabase.rpc("vehicle_update", params);
  if (error) {
    const err = new Error(error.message) as Error & { stale?: boolean };
    err.stale = error.code === "40001";
    throw err;
  }
  return data;
}
