/**
 * Canonical Fleetwize vocabularies, labels and transition rules.
 * Single source for web, field app and (later) server functions.
 * Items marked PROVISIONAL follow documented proposals — see docs/decisions/README.md.
 */

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand";

/* ---------- Roles (per-facility) ---------- */
export const ROLES = ["vehicle_analyst", "vehicle_admin", "vehicle_manager", "system_admin"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  vehicle_analyst: "Vehicle Analyst",
  vehicle_admin: "Vehicle Admin",
  vehicle_manager: "Vehicle Manager",
  system_admin: "System Admin",
};

/* ---------- Vehicle operational status (PROVISIONAL P-01) ---------- */
export const OPERATIONAL_STATUSES = [
  "registered",
  "in_facility",
  "in_custody",
  "ownership_transferred",
  "inactive",
] as const;
export type OperationalStatus = (typeof OPERATIONAL_STATUSES)[number];
export const OPERATIONAL_STATUS: Record<OperationalStatus, { label: string; tone: Tone }> = {
  registered: { label: "Registered", tone: "neutral" },
  in_facility: { label: "In facility", tone: "success" },
  in_custody: { label: "In temporary custody", tone: "info" },
  ownership_transferred: { label: "Ownership transferred", tone: "brand" },
  inactive: { label: "Inactive", tone: "neutral" },
};

/* ---------- Movement event types ---------- */
// Temporary handover and permanent ownership transfer are always distinct (MOV-01).
export const MOVEMENT_TYPES = [
  "check_in",
  "temporary_handover",
  "return",
  "ownership_transfer",
  "facility_transfer",
  "reversal",
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export const MOVEMENT_TYPE: Record<MovementType, { label: string; tone: Tone }> = {
  check_in: { label: "Check-in", tone: "success" },
  temporary_handover: { label: "Temporary handover", tone: "info" },
  return: { label: "Return", tone: "success" },
  ownership_transfer: { label: "Permanent ownership transfer", tone: "brand" },
  facility_transfer: { label: "Facility transfer", tone: "warning" },
  reversal: { label: "Reversal", tone: "danger" },
};

/* ---------- Maintenance lifecycle (APPROVED D-004) ---------- */
export const MAINTENANCE_STATUSES = [
  "reported",
  "scheduled",
  "in_progress",
  "completed",
  "closed",
  "cancelled",
] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];
export const MAINTENANCE_STATUS: Record<MaintenanceStatus, { label: string; tone: Tone }> = {
  reported: { label: "Reported", tone: "warning" },
  scheduled: { label: "Scheduled", tone: "info" },
  in_progress: { label: "In progress", tone: "warning" },
  completed: { label: "Completed", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const MAINTENANCE_NEXT: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  reported: ["scheduled", "cancelled"],
  scheduled: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: ["closed"],
  closed: [],
  cancelled: [],
};

export function allowedMaintenanceTransitions(from: MaintenanceStatus): MaintenanceStatus[] {
  return MAINTENANCE_NEXT[from];
}

export function canTransitionMaintenance(from: MaintenanceStatus, to: MaintenanceStatus): boolean {
  return MAINTENANCE_NEXT[from].includes(to);
}

/** Open = needs attention on the overview (anything not closed or cancelled). */
export function isMaintenanceOpen(status: MaintenanceStatus): boolean {
  return status !== "closed" && status !== "cancelled";
}

/* ---------- Maintenance priority (PROVISIONAL P-02) ---------- */
export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "info" },
  high: { label: "High", tone: "warning" },
  critical: { label: "Critical", tone: "danger" },
};

/* ---------- Offline sync states (OFF-02) ---------- */
export const SYNC_STATES = ["draft", "queued", "syncing", "synced", "failed", "conflict"] as const;
export type SyncState = (typeof SYNC_STATES)[number];
export const SYNC_STATE: Record<SyncState, { label: string; tone: Tone; serverConfirmed: boolean }> =
  {
    draft: { label: "Draft", tone: "neutral", serverConfirmed: false },
    queued: { label: "Queued", tone: "info", serverConfirmed: false },
    syncing: { label: "Syncing", tone: "info", serverConfirmed: false },
    synced: { label: "Synced", tone: "success", serverConfirmed: true },
    failed: { label: "Failed", tone: "danger", serverConfirmed: false },
    conflict: { label: "Conflict", tone: "warning", serverConfirmed: false },
  };

/** Only a server-confirmed sync counts as a completed movement. */
export function isServerConfirmed(state: SyncState): boolean {
  return SYNC_STATE[state].serverConfirmed;
}

/** Drafts that need the persistent sync banner on the field app. */
export function needsSyncAttention(state: SyncState): boolean {
  return state !== "synced";
}

/* ---------- Account status ---------- */
export const ACCOUNT_STATUS = {
  active: { label: "Active", tone: "success" as Tone },
  invited: { label: "Invited", tone: "info" as Tone },
  deactivated: { label: "Deactivated", tone: "neutral" as Tone },
};
export type AccountStatus = keyof typeof ACCOUNT_STATUS;

/* ---------- Vehicle attributes (PROVISIONAL P-19) ---------- */
// Suggested values; the database stores free text so new categories don't need a release.
export const VEHICLE_CATEGORIES = ["Sedan", "SUV", "Pickup", "Van", "Bus", "Truck", "Motorcycle", "Other"] as const;
export const FUEL_TYPES = ["Petrol", "Diesel", "Electric", "Hybrid", "CNG / LPG", "Other"] as const;
export const VEHICLE_CLASSIFICATIONS = ["new", "refurbished"] as const;
export type VehicleClassification = (typeof VEHICLE_CLASSIFICATIONS)[number];
export const VEHICLE_CLASSIFICATION_LABEL: Record<VehicleClassification, string> = {
  new: "New",
  refurbished: "Refurbished",
};
