import { describe, expect, it } from "vitest";

import {
  assignableRoles,
  canChangeAssignment,
  canGrantSystemAdmin,
  canInvite,
  canManageUser,
  canSeeArea,
  hasNoAccess,
  type AccessSubject,
} from "./access";
import { safeRedirect } from "./session";

const LAG = "lag";
const ABJ = "abj";

function person(id: string, over: Partial<AccessSubject> = {}): AccessSubject {
  return { id, status: "active", isSystemAdmin: false, assignments: [], ...over };
}
const admin = person("admin", { isSystemAdmin: true });
const managerLag = person("mgr", { assignments: [{ facilityId: LAG, role: "vehicle_manager", active: true }] });
const analystLag = person("ana", { assignments: [{ facilityId: LAG, role: "vehicle_analyst", active: true }] });
const analystBoth = person("ana2", {
  assignments: [
    { facilityId: LAG, role: "vehicle_analyst", active: true },
    { facilityId: ABJ, role: "vehicle_analyst", active: true },
  ],
});

describe("who can assign roles", () => {
  it("System Admin can assign any facility role, including Vehicle Manager", () => {
    expect(assignableRoles(admin, LAG)).toEqual(["vehicle_analyst", "vehicle_admin", "vehicle_manager"]);
  });
  it("a Vehicle Manager can assign only Analyst or Admin, and only at their facility", () => {
    expect(assignableRoles(managerLag, LAG)).toEqual(["vehicle_analyst", "vehicle_admin"]);
    expect(assignableRoles(managerLag, ABJ)).toEqual([]);
  });
  it("Analysts cannot assign roles or invite", () => {
    expect(assignableRoles(analystLag, LAG)).toEqual([]);
    expect(canInvite(analystLag)).toBe(false);
  });
  it("a deactivated manager can do nothing", () => {
    expect(assignableRoles({ ...managerLag, status: "deactivated" }, LAG)).toEqual([]);
  });
});

describe("nobody changes their own access", () => {
  it("not even a System Admin", () => {
    expect(canChangeAssignment(admin, admin, LAG)).toBe(false);
    expect(canManageUser(admin, admin)).toBe(false);
    expect(canGrantSystemAdmin(admin, admin)).toBe(false);
  });
});

describe("account management by managers", () => {
  it("manager can manage an analyst whose only facility they manage", () => {
    expect(canManageUser(managerLag, analystLag)).toBe(true);
  });
  it("manager cannot manage someone who also works at a facility they don't manage", () => {
    expect(canManageUser(managerLag, analystBoth)).toBe(false);
  });
  it("manager cannot change another manager or a System Admin", () => {
    const otherMgr = person("mgr2", { assignments: [{ facilityId: LAG, role: "vehicle_manager", active: true }] });
    expect(canChangeAssignment(managerLag, otherMgr, LAG)).toBe(false);
    expect(canManageUser(managerLag, otherMgr)).toBe(false);
    expect(canManageUser(managerLag, admin)).toBe(false);
  });
  it("only a System Admin can grant System Admin", () => {
    expect(canGrantSystemAdmin(managerLag, analystLag)).toBe(false);
    expect(canGrantSystemAdmin(admin, analystLag)).toBe(true);
  });
});

describe("navigation by role", () => {
  it("analysts don't see Users, Reports or Audit", () => {
    expect(canSeeArea(analystLag, "users")).toBe(false);
    expect(canSeeArea(analystLag, "reports")).toBe(false);
    expect(canSeeArea(analystLag, "audit")).toBe(false);
    expect(canSeeArea(analystLag, "vehicles")).toBe(true);
  });
  it("managers see Users and Audit", () => {
    expect(canSeeArea(managerLag, "users")).toBe(true);
    expect(canSeeArea(managerLag, "audit")).toBe(true);
  });
  it("someone with no facility and no admin role has no access", () => {
    const nobody = person("x");
    expect(hasNoAccess(nobody)).toBe(true);
    expect(canSeeArea(nobody, "vehicles")).toBe(false);
  });
});

describe("post sign-in destination", () => {
  it("only allows same-site paths, defaulting to the overview", () => {
    expect(safeRedirect("/vehicles?q=1")).toBe("/vehicles?q=1");
    expect(safeRedirect("https://evil.example/steal")).toBe("/overview");
    expect(safeRedirect("//evil.example")).toBe("/overview");
    expect(safeRedirect(undefined)).toBe("/overview");
    expect(safeRedirect("/")).toBe("/overview");
  });
});
