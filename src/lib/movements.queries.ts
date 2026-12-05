import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { MovementType } from "./domain";

export interface MovementListItem {
  id: string;
  ref: string;
  vehicleId: string;
  registration: string;
  type: MovementType;
  facilityId: string;
  destinationFacilityId: string | null;
  facilityName: string;
  destinationFacilityName: string | null;
  fromLabel: string;
  toLabel: string;
  actorName: string;
  occurredAt: string;
  relatedMovementId?: string | null;
  reason?: string | null;
}

/**
 * Read the latest movement events. Row-level security remains authoritative; this query
 * deliberately does not attempt to widen access based on the selected UI facility scope.
 * The related lookups are also protected by their own facility policies.
 */
export const movementsQueryOptions = queryOptions({
  queryKey: ["movements"],
  queryFn: async (): Promise<MovementListItem[]> => {
    const { data: movementRows, error } = await supabase
      .from("movements")
      .select(
        "id, ref, vehicle_id, movement_type, facility_id, destination_facility_id, from_label, to_label, actor_name, occurred_at, related_movement_id, reason",
      )
      .order("occurred_at", { ascending: false })
      .limit(500);

    if (error) throw error;
    if (!movementRows?.length) return [];

    const vehicleIds = [...new Set(movementRows.map((row) => row.vehicle_id))];
    const facilityIds = [
      ...new Set(
        movementRows.flatMap((row) => [row.facility_id, row.destination_facility_id].filter((id): id is string => !!id)),
      ),
    ];

    const [vehiclesResult, facilitiesResult] = await Promise.all([
      supabase.from("vehicles").select("id, registration_number").in("id", vehicleIds),
      supabase.from("facilities").select("id, name").in("id", facilityIds),
    ]);
    if (vehiclesResult.error) throw vehiclesResult.error;
    if (facilitiesResult.error) throw facilitiesResult.error;

    const registrations = new Map((vehiclesResult.data ?? []).map((vehicle) => [vehicle.id, vehicle.registration_number]));
    const facilityNames = new Map((facilitiesResult.data ?? []).map((facility) => [facility.id, facility.name]));

    return movementRows.map((row) => ({
      id: row.id,
      ref: row.ref,
      vehicleId: row.vehicle_id,
      registration: registrations.get(row.vehicle_id) ?? "Vehicle unavailable",
      type: row.movement_type,
      facilityId: row.facility_id,
      destinationFacilityId: row.destination_facility_id,
      facilityName: facilityNames.get(row.facility_id) ?? "Restricted facility",
      destinationFacilityName: row.destination_facility_id
        ? (facilityNames.get(row.destination_facility_id) ?? "Restricted facility")
        : null,
      fromLabel: row.from_label,
      toLabel: row.to_label,
      actorName: row.actor_name,
      occurredAt: row.occurred_at,
      relatedMovementId: row.related_movement_id,
      reason: row.reason,
    }));
  },
});

export interface MovementFilters {
  group: "all" | "custody" | "ownership" | "facility" | "corrections";
  search: string;
  inScope: (facilityId: string | null) => boolean;
}

/** Shared, deterministic filtering for the movement register and its unit tests. */
export function filterMovements(rows: MovementListItem[], filters: MovementFilters): MovementListItem[] {
  const query = filters.search.trim().toLocaleLowerCase();
  return rows.filter((movement) => {
    const visibleInScope =
      filters.inScope(movement.facilityId) ||
      (movement.destinationFacilityId ? filters.inScope(movement.destinationFacilityId) : false);
    if (!visibleInScope) return false;

    const typeMatches =
      filters.group === "all" ||
      (filters.group === "custody" && ["check_in", "temporary_handover", "return"].includes(movement.type)) ||
      (filters.group === "ownership" && movement.type === "ownership_transfer") ||
      (filters.group === "facility" && movement.type === "facility_transfer") ||
      (filters.group === "corrections" && movement.type === "reversal");
    if (!typeMatches) return false;
    if (!query) return true;

    return [
      movement.ref,
      movement.registration,
      movement.fromLabel,
      movement.toLabel,
      movement.actorName,
      movement.facilityName,
      movement.destinationFacilityName ?? "",
    ].some((value) => value.toLocaleLowerCase().includes(query));
  });
}

/* ---------- Transactional movement writes (database functions are the authority) ---------- */

function mapRpcError(error: { message: string; code?: string | undefined }): Error & { stale?: boolean } {
  const err = new Error(error.message) as Error & { stale?: boolean };
  err.stale = error.code === "40001";
  return err;
}

export async function recordCheckIn(args: {
  vehicleId: string;
  expectedVersion: number;
  odometerKm?: number | null;
  conditionNote?: string;
  reason?: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_check_in", {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    ...(args.odometerKm !== undefined && args.odometerKm !== null ? { _odometer_km: args.odometerKm } : {}),
    ...(args.conditionNote ? { _condition_note: args.conditionNote } : {}),
    ...(args.reason ? { _reason: args.reason } : {}),
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}

export async function recordTemporaryHandover(args: {
  vehicleId: string;
  expectedVersion: number;
  custodianName: string;
  custodianPhone: string;
  reason: string;
  odometerKm?: number | null;
  conditionNote?: string;
  expectedReturnAt?: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_temporary_handover", {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    _custodian_name: args.custodianName,
    _custodian_phone: args.custodianPhone,
    _reason: args.reason,
    ...(args.odometerKm !== undefined && args.odometerKm !== null ? { _odometer_km: args.odometerKm } : {}),
    ...(args.conditionNote ? { _condition_note: args.conditionNote } : {}),
    ...(args.expectedReturnAt ? { _expected_return_at: args.expectedReturnAt } : {}),
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}

export async function recordReturn(args: {
  vehicleId: string;
  expectedVersion: number;
  odometerKm?: number | null;
  conditionNote?: string;
  reason?: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_return", {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    ...(args.odometerKm !== undefined && args.odometerKm !== null ? { _odometer_km: args.odometerKm } : {}),
    ...(args.conditionNote ? { _condition_note: args.conditionNote } : {}),
    ...(args.reason ? { _reason: args.reason } : {}),
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}

export async function recordOwnershipTransfer(args: {
  vehicleId: string;
  expectedVersion: number;
  newOwner: string;
  effectiveDate: string;
  reason: string;
  odometerKm?: number | null;
  conditionNote?: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_ownership_transfer", {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    _new_owner: args.newOwner,
    _effective_date: args.effectiveDate,
    _reason: args.reason,
    ...(args.odometerKm !== undefined && args.odometerKm !== null ? { _odometer_km: args.odometerKm } : {}),
    ...(args.conditionNote ? { _condition_note: args.conditionNote } : {}),
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}

export async function recordFacilityTransfer(args: {
  vehicleId: string;
  expectedVersion: number;
  destinationFacilityId: string;
  reason: string;
  odometerKm?: number | null;
  conditionNote?: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_facility_transfer", {
    _vehicle: args.vehicleId,
    _expected_version: args.expectedVersion,
    _destination_facility: args.destinationFacilityId,
    _reason: args.reason,
    ...(args.odometerKm !== undefined && args.odometerKm !== null ? { _odometer_km: args.odometerKm } : {}),
    ...(args.conditionNote ? { _condition_note: args.conditionNote } : {}),
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}

export async function reverseMovement(args: {
  movementId: string;
  expectedVersion: number;
  reason: string;
  clientTxnId?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("movement_reverse", {
    _movement_id: args.movementId,
    _expected_version: args.expectedVersion,
    _reason: args.reason,
    ...(args.clientTxnId ? { _client_txn_id: args.clientTxnId } : {}),
  });
  if (error) throw mapRpcError(error);
  return data;
}
