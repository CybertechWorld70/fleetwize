import { describe, expect, it } from "vitest";

import { canAuthoriseOwnershipTransfer, canEditVehicles, type AccessSubject } from "./access";
import { diffVehicle, EMPTY_VEHICLE, registrationKey, validateVehicle, type VehicleFormValues } from "./vehicles";

const NOW = new Date("2026-11-12T12:00:00Z");
const valid: VehicleFormValues = {
  ...EMPTY_VEHICLE,
  registration_number: "lnd-482-ka",
  make: "Toyota",
  model: "Hilux",
  legal_owner: "Fleetwize Logistics Ltd",
  facility_id: "lag",
  odometer_km: "42000",
};

describe("duplicate matching (P-04)", () => {
  it("treats registration numbers as the same regardless of case, spaces or dashes", () => {
    expect(registrationKey("LND-482-KA")).toBe(registrationKey("lnd 482ka"));
  });
});

describe("required fields when adding a vehicle (P-19)", () => {
  it("accepts registration, make, model, legal owner and facility with no VIN", () => {
    expect(validateVehicle(valid, "create", NOW)).toEqual({});
  });
  it("requires registration number, make, model, legal owner and facility", () => {
    const e = validateVehicle(EMPTY_VEHICLE, "create", NOW);
    expect(Object.keys(e).sort()).toEqual(["facility_id", "legal_owner", "make", "model", "registration_number"]);
  });
  it("rejects a VIN with symbols", () => {
    expect(validateVehicle({ ...valid, vin: "ABC-123!" }, "create", NOW).vin).toBeDefined();
  });
  it("allows model years from 1950 up to next year only", () => {
    expect(validateVehicle({ ...valid, year: "2027" }, "create", NOW).year).toBeUndefined();
    expect(validateVehicle({ ...valid, year: "2028" }, "create", NOW).year).toBeDefined();
    expect(validateVehicle({ ...valid, year: "1949" }, "create", NOW).year).toBeDefined();
  });
});

describe("editing a vehicle (P-21)", () => {
  it("needs a reason when the registration number changes", () => {
    expect(diffVehicle(valid, { ...valid, registration_number: "ABJ-100-XY" }).needsReason).toBe(true);
  });
  it("does not need a reason when only spacing or case of the registration changes", () => {
    const d = diffVehicle(valid, { ...valid, registration_number: "LND 482 KA" });
    expect(d.needsReason).toBe(false);
  });
  it("needs a reason when the odometer goes down", () => {
    expect(diffVehicle(valid, { ...valid, odometer_km: "41000" }).needsReason).toBe(true);
  });
  it("does not need a reason when the odometer goes up or colour changes", () => {
    const d = diffVehicle(valid, { ...valid, odometer_km: "43000", colour: "White" });
    expect(d.needsReason).toBe(false);
    expect(d.changes).toEqual({ odometer_km: 43000, colour: "White" });
  });
  it("never sends facility or legal owner as edits", () => {
    const d = diffVehicle(valid, { ...valid, facility_id: "abj", legal_owner: "Someone Else" });
    expect(d.changes).toEqual({});
  });
});

const person = (over: Partial<AccessSubject>): AccessSubject => ({
  id: "u",
  status: "active",
  isSystemAdmin: false,
  assignments: [],
  ...over,
});

describe("who can add and edit vehicles (P-18)", () => {
  it("lets Vehicle Admins and Managers edit at their own facility only", () => {
    const admin = person({ assignments: [{ facilityId: "lag", role: "vehicle_admin", active: true }] });
    const mgr = person({ assignments: [{ facilityId: "lag", role: "vehicle_manager", active: true }] });
    expect(canEditVehicles(admin, "lag")).toBe(true);
    expect(canEditVehicles(mgr, "lag")).toBe(true);
    expect(canEditVehicles(admin, "abj")).toBe(false);
  });
  it("does not let Vehicle Analysts edit", () => {
    const analyst = person({ assignments: [{ facilityId: "lag", role: "vehicle_analyst", active: true }] });
    expect(canEditVehicles(analyst, "lag")).toBe(false);
  });
  it("lets System Admins edit anywhere, unless deactivated", () => {
    expect(canEditVehicles(person({ isSystemAdmin: true }), "abj")).toBe(true);
    expect(canEditVehicles(person({ isSystemAdmin: true, status: "deactivated" }), "abj")).toBe(false);
  });
});

describe("permanent ownership transfer authority (P-09)", () => {
  it("is Vehicle Manager at the facility or System Admin, never Vehicle Admin", () => {
    const admin = person({ assignments: [{ facilityId: "lag", role: "vehicle_admin", active: true }] });
    const mgr = person({ assignments: [{ facilityId: "lag", role: "vehicle_manager", active: true }] });
    expect(canAuthoriseOwnershipTransfer(admin, "lag")).toBe(false);
    expect(canAuthoriseOwnershipTransfer(mgr, "lag")).toBe(true);
    expect(canAuthoriseOwnershipTransfer(mgr, "abj")).toBe(false);
    expect(canAuthoriseOwnershipTransfer(person({ isSystemAdmin: true }), "abj")).toBe(true);
  });
});
