import { describe, expect, it } from "vitest";
import { canTransferFacility, type AccessSubject } from "./access";
import { canReverseTarget, movementEligibility, parseOdometer, validateHandover, validateOwnershipTransfer, validateReversal } from "./movements";
const manager: AccessSubject = { id: "manager", status: "active", isSystemAdmin: false, assignments: [{ facilityId: "sending", role: "vehicle_manager", active: true }] };
const analyst: AccessSubject = { ...manager, assignments: [{ facilityId: "sending", role: "vehicle_analyst", active: true }] };
describe("movement authority", () => {
  it("sending manager can transfer without destination assignment", () => expect(canTransferFacility(manager, "sending")).toBe(true));
  it("unrelated manager cannot transfer", () => expect(canTransferFacility(manager, "unrelated")).toBe(false));
  it("analysts cannot authorise a facility transfer", () => expect(canTransferFacility(analyst, "sending")).toBe(false));
  it("vehicle admins cannot authorise a facility transfer", () => expect(canTransferFacility({ ...manager, assignments: [{ facilityId: "sending", role: "vehicle_admin", active: true }] }, "sending")).toBe(false));
  it("System Admin overrides facility scope", () => expect(canTransferFacility({ ...manager, isSystemAdmin: true }, "unrelated")).toBe(true));
});
describe("movement state", () => {
  const eligibility = (status: "registered" | "in_facility" | "in_custody", blocking = false) => movementEligibility({ status, facilityId: "sending", hasBlockingMaintenance: blocking, actor: analyst });
  it("registered vehicles can check in", () => expect(eligibility("registered").checkIn).toBe(true));
  it("duplicate check-ins are unavailable", () => expect(eligibility("in_facility").checkIn).toBe(false));
  it("custody uses return rather than check-in", () => { expect(eligibility("in_custody").returnVehicle).toBe(true); expect(eligibility("in_custody").checkIn).toBe(false); });
  it("blocking maintenance prevents handover", () => expect(eligibility("in_facility", true).temporaryHandover.allowed).toBe(false));
  it("only managers authorise ownership", () => expect(eligibility("in_facility").ownershipTransfer).toBe(false));
});
describe("reversal", () => {
  const movements = [{ id: "latest", type: "return" as const, relatedMovementId: "older" }, { id: "older", type: "temporary_handover" as const, relatedMovementId: null }];
  it("older movements cannot be reversed", () => expect(canReverseTarget({ movementId: "older", movements, facilityId: "sending", actor: manager })).toBe(false));
  it("manager can reverse latest", () => expect(canReverseTarget({ movementId: "latest", movements, facilityId: "sending", actor: manager })).toBe(true));
  it("analyst cannot reverse latest", () => expect(canReverseTarget({ movementId: "latest", movements, facilityId: "sending", actor: analyst })).toBe(false));
  it("reversals cannot be reversed", () => expect(canReverseTarget({ movementId: "rev", movements: [{ id: "rev", type: "reversal", relatedMovementId: "latest" }], facilityId: "sending", actor: manager })).toBe(false));
  it("reason is mandatory", () => expect(validateReversal("")).not.toBeNull());
});
describe("movement fields", () => {
  it("handover requires custodian and contact", () => { const e = validateHandover({ custodianName: "", custodianPhone: "", reason: "Inspection", odometerKm: "100" }); expect(e["custodianName"]).toBeDefined(); expect(e["custodianPhone"]).toBeDefined(); });
  it("ownership confirmation is mandatory", () => expect(validateOwnershipTransfer({ currentOwner: "Fleet", newOwner: "Buyer", effectiveDate: "2026-12-05", reason: "Sale", odometerKm: "100", confirmed: false })["confirmed"]).toBeDefined());
  it("same legal owner is not a transfer", () => expect(validateOwnershipTransfer({ currentOwner: "Fleet", newOwner: "fleet", effectiveDate: "2026-12-05", reason: "Sale", odometerKm: "100", confirmed: true })["newOwner"]).toBeDefined());
  it("odometer accepts whole kilometres only", () => { expect(parseOdometer("100").value).toBe(100); expect(parseOdometer("100.5").error).toBeDefined(); });
});