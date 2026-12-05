/**
 * Who-can-do-what rules for the interface. The database functions are the authority
 * (they re-check everything); these mirror them so screens only offer allowed actions.
 * PROVISIONAL rules are listed in docs/decisions/README.md (P-12, P-15, P-16).
 */
import type { AccountStatus, Role } from "./domain";

export type FacilityRole = Exclude<Role, "system_admin">;

export const FACILITY_ROLES: FacilityRole[] = ["vehicle_analyst", "vehicle_admin", "vehicle_manager"];

export interface Assignment {
  facilityId: string;
  role: FacilityRole;
  active: boolean;
}

export interface AccessSubject {
  id: string;
  status: AccountStatus;
  isSystemAdmin: boolean;
  assignments: Assignment[];
}

function activeAssignments(s: AccessSubject) {
  return s.assignments.filter((a) => a.active);
}

export function isActive(s: AccessSubject) {
  return s.status === "active";
}

export function roleAt(s: AccessSubject, facilityId: string): FacilityRole | null {
  return activeAssignments(s).find((a) => a.facilityId === facilityId)?.role ?? null;
}

export function hasAnyRole(s: AccessSubject, roles: FacilityRole[]) {
  return isActive(s) && activeAssignments(s).some((a) => roles.includes(a.role));
}

/** Signed in but nothing to work on yet: not a System Admin and no facility assignment. */
export function hasNoAccess(s: AccessSubject) {
  return !s.isSystemAdmin && activeAssignments(s).length === 0;
}

/* ---------- Navigation (PROVISIONAL P-16) ---------- */
export type Area =
  | "overview"
  | "vehicles"
  | "movements"
  | "maintenance"
  | "facilities"
  | "users"
  | "reports"
  | "audit"
  | "settings";

export function canSeeArea(s: AccessSubject, area: Area): boolean {
  if (!isActive(s)) return false;
  if (s.isSystemAdmin) return true;
  if (hasNoAccess(s)) return area === "settings";
  switch (area) {
    case "users":
      return hasAnyRole(s, ["vehicle_manager"]);
    case "reports":
    case "audit": // P-12
      return hasAnyRole(s, ["vehicle_manager", "vehicle_admin"]);
    default:
      return true;
  }
}

/* ---------- User administration (PROVISIONAL P-15) ---------- */

/** Roles the actor may assign at a facility. System Admin: any. Vehicle Manager: Analyst or Admin. */
export function assignableRoles(actor: AccessSubject, facilityId: string): FacilityRole[] {
  if (!isActive(actor)) return [];
  if (actor.isSystemAdmin) return [...FACILITY_ROLES];
  if (roleAt(actor, facilityId) === "vehicle_manager") return ["vehicle_analyst", "vehicle_admin"];
  return [];
}

/** May the actor change (or remove) the target's existing role at this facility? */
export function canChangeAssignment(actor: AccessSubject, target: AccessSubject, facilityId: string) {
  if (actor.id === target.id || !isActive(actor)) return false;
  if (actor.isSystemAdmin) return true;
  const current = roleAt(target, facilityId);
  return roleAt(actor, facilityId) === "vehicle_manager" && current !== "vehicle_manager";
}

/** Account-level actions: deactivate, reactivate, resend invitation. */
export function canManageUser(actor: AccessSubject, target: AccessSubject) {
  if (actor.id === target.id || !isActive(actor)) return false;
  if (actor.isSystemAdmin) return true;
  if (target.isSystemAdmin) return false;
  const targetActive = activeAssignments(target);
  if (targetActive.length === 0) return false;
  return targetActive.every(
    (a) => a.role !== "vehicle_manager" && roleAt(actor, a.facilityId) === "vehicle_manager",
  );
}

export function canGrantSystemAdmin(actor: AccessSubject, target: AccessSubject) {
  return isActive(actor) && actor.isSystemAdmin && actor.id !== target.id;
}

/** Can the actor invite anyone at all? */
export function canInvite(actor: AccessSubject) {
  return isActive(actor) && (actor.isSystemAdmin || hasAnyRole(actor, ["vehicle_manager"]));
}

/* ---------- Plain-language permission summary (shown before saving) ---------- */
export const ROLE_SUMMARY: Record<Role, string[]> = {
  vehicle_analyst: [
    "Find and view vehicles at this facility",
    "Record check-ins, returns and temporary handovers from the field app",
    "Cannot see the audit log, reports or manage users",
  ],
  vehicle_admin: [
    "Everything a Vehicle Analyst can do",
    "Register and edit vehicle records",
    "See reports and the audit log for this facility",
  ],
  vehicle_manager: [
    "Everything a Vehicle Admin can do",
    "Invite people and assign Analyst or Admin roles at this facility",
    "Authorise permanent ownership transfers and reversals",
  ],
  system_admin: [
    "Access to every facility",
    "Assign any role, including Vehicle Manager",
    "Grant or revoke System Admin for others",
  ],
};

/* ---------- Vehicle register (PROVISIONAL P-18, mirrors can_edit_vehicles) ---------- */

/** Register and edit vehicles: Vehicle Admin or Vehicle Manager at the facility, or System Admin. */
export function canEditVehicles(s: AccessSubject, facilityId: string): boolean {
  if (!isActive(s)) return false;
  if (s.isSystemAdmin) return true;
  const role = roleAt(s, facilityId);
  return role === "vehicle_admin" || role === "vehicle_manager";
}

/** Audit entries for a facility (P-12): Vehicle Admin/Manager there, or System Admin. */
export function canSeeFacilityAudit(s: AccessSubject, facilityId: string): boolean {
  return canEditVehicles(s, facilityId);
}

/* ---------- Movements (PROVISIONAL P-09, wired in Milestone 5) ---------- */

/** Record check-in, temporary handover, and return: any active role at the facility, or System Admin. */
export function canRecordMovement(s: AccessSubject, facilityId: string): boolean {
  if (!isActive(s)) return false;
  return s.isSystemAdmin || roleAt(s, facilityId) !== null;
}

/** Transfer a vehicle to another facility (PROVISIONAL P-22): Vehicle Admin/Manager at the source facility, or System Admin. */
export function canTransferFacility(s: AccessSubject, facilityId: string): boolean {
  return canEditVehicles(s, facilityId);
}

/** Permanent ownership transfer and reversals: Vehicle Manager at the facility, or System Admin. */
export function canAuthoriseOwnershipTransfer(s: AccessSubject, facilityId: string): boolean {
  if (!isActive(s)) return false;
  return s.isSystemAdmin || roleAt(s, facilityId) === "vehicle_manager";
}

/** Reverse a movement (PROVISIONAL P-10): Vehicle Manager at the facility, or System Admin. */
export function canReverseMovement(s: AccessSubject, facilityId: string): boolean {
  return canAuthoriseOwnershipTransfer(s, facilityId);
}
