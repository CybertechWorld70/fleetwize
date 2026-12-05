/**
 * Movement eligibility and validation rules shared by web and field dialogs.
 * They mirror the database functions in 0005_fleetwize_movements.sql (the database stays the authority).
 */
import {
  canAuthoriseOwnershipTransfer,
  canRecordMovement,
  canReverseMovement,
  canTransferFacility,
  type AccessSubject,
} from "./access";
import type { MovementType, OperationalStatus } from "./domain";

export type MovementActionKind =
  | "check_in"
  | "temporary_handover"
  | "return"
  | "facility_transfer"
  | "ownership_transfer";

export interface MovementEligibility {
  checkIn: boolean;
  temporaryHandover: { allowed: boolean; blockedByMaintenance: boolean };
  returnVehicle: boolean;
  facilityTransfer: boolean;
  ownershipTransfer: boolean;
}

/** Determine which movement actions are available for a vehicle's current state and the user's role. */
export function movementEligibility(args: {
  status: OperationalStatus;
  facilityId: string;
  hasBlockingMaintenance: boolean;
  actor: AccessSubject;
}): MovementEligibility {
  const { status, facilityId, hasBlockingMaintenance, actor } = args;
  const canRecord = canRecordMovement(actor, facilityId);
  const inFacilityOrRegistered = status === "in_facility" || status === "registered";
  return {
    checkIn: canRecord && (status === "registered" || status === "inactive"),
    temporaryHandover: {
      allowed: canRecord && status === "in_facility" && !hasBlockingMaintenance,
      blockedByMaintenance: canRecord && status === "in_facility" && hasBlockingMaintenance,
    },
    returnVehicle: canRecord && status === "in_custody",
    facilityTransfer: canTransferFacility(actor, facilityId) && inFacilityOrRegistered,
    ownershipTransfer: canAuthoriseOwnershipTransfer(actor, facilityId) && inFacilityOrRegistered,
  };
}

/**
 * Only the most recent movement on a vehicle can be reversed, provided it is not itself a reversal
 * and has not already been reversed (PROVISIONAL P-10, PRD BL-07/08).
 */
export function canReverseTarget(args: {
  movementId: string;
  movements: { id: string; type: MovementType; relatedMovementId: string | null }[];
  facilityId: string;
  actor: AccessSubject;
}): boolean {
  const { movementId, movements, facilityId, actor } = args;
  if (!canReverseMovement(actor, facilityId)) return false;
  const latest = movements[0];
  if (!latest || latest.id !== movementId) return false;
  if (latest.type === "reversal") return false;
  return !movements.some((m) => m.type === "reversal" && m.relatedMovementId === movementId);
}

export function isMovementReversed(
  movementId: string,
  movements: { type: MovementType; relatedMovementId: string | null }[],
): boolean {
  return movements.some((m) => m.type === "reversal" && m.relatedMovementId === movementId);
}

const INT = /^\d+$/;

export function parseOdometer(raw: string): { value: number | null; error?: string } {
  const t = raw.trim();
  if (!t) return { value: null };
  const n = Number(t);
  if (!INT.test(t) || n > 5_000_000) {
    return { value: null, error: "Enter whole kilometres (0–5,000,000)" };
  }
  return { value: n };
}

export function validateHandover(values: {
  custodianName: string;
  custodianPhone: string;
  reason: string;
  odometerKm: string;
}) {
  const errors: Record<string, string> = {};
  if (values.custodianName.trim().length < 2) errors["custodianName"] = "Enter the receiving custodian's name";
  if (values.custodianPhone.trim().length < 5) errors["custodianPhone"] = "Enter a contact phone number";
  if (values.reason.trim().length < 3) errors["reason"] = "Enter a reason for the temporary handover";
  const odo = parseOdometer(values.odometerKm);
  if (odo.error) errors["odometerKm"] = odo.error;
  return errors;
}

export function validateOwnershipTransfer(values: {
  currentOwner: string;
  newOwner: string;
  effectiveDate: string;
  reason: string;
  odometerKm: string;
  confirmed: boolean;
}) {
  const errors: Record<string, string> = {};
  const next = values.newOwner.trim();
  if (next.length < 2) errors["newOwner"] = "Enter the new legal owner";
  else if (next.toLocaleLowerCase() === values.currentOwner.trim().toLocaleLowerCase()) {
    errors["newOwner"] = "New legal owner must differ from the current owner";
  }
  if (!values.effectiveDate.trim()) errors["effectiveDate"] = "Choose the effective date";
  if (values.reason.trim().length < 3) errors["reason"] = "Enter a reason for this permanent transfer";
  const odo = parseOdometer(values.odometerKm);
  if (odo.error) errors["odometerKm"] = odo.error;
  if (!values.confirmed) errors["confirmed"] = "Confirm that you are transferring permanent legal ownership";
  return errors;
}

export function validateFacilityTransfer(values: {
  currentFacilityId: string;
  destinationFacilityId: string;
  reason: string;
  odometerKm: string;
}) {
  const errors: Record<string, string> = {};
  if (!values.destinationFacilityId || values.destinationFacilityId === values.currentFacilityId) {
    errors["destinationFacilityId"] = "Choose a different active destination facility";
  }
  if (values.reason.trim().length < 3) errors["reason"] = "Enter a reason for the facility transfer";
  const odo = parseOdometer(values.odometerKm);
  if (odo.error) errors["odometerKm"] = odo.error;
  return errors;
}

export function validateReversal(reason: string) {
  if (reason.trim().length < 3) return "Enter a reason for reversing this movement (at least 3 characters)";
  return null;
}