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
        "id, ref, vehicle_id, movement_type, facility_id, destination_facility_id, from_label, to_label, actor_name, occurred_at",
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
