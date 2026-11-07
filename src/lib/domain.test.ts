import { describe, expect, it } from "vitest";

import {
  allowedMaintenanceTransitions,
  canTransitionMaintenance,
  isMaintenanceOpen,
  isServerConfirmed,
  MOVEMENT_TYPE,
} from "./domain";

describe("maintenance lifecycle (Reported → Scheduled → In progress → Completed → Closed, + Cancelled)", () => {
  it("follows the approved order", () => {
    expect(allowedMaintenanceTransitions("reported")).toContain("scheduled");
    expect(allowedMaintenanceTransitions("scheduled")).toContain("in_progress");
    expect(allowedMaintenanceTransitions("in_progress")).toContain("completed");
    expect(allowedMaintenanceTransitions("completed")).toEqual(["closed"]);
  });

  it("cannot skip steps", () => {
    expect(canTransitionMaintenance("reported", "completed")).toBe(false);
    expect(canTransitionMaintenance("scheduled", "closed")).toBe(false);
  });

  it("allows cancel from every open state before completion", () => {
    for (const s of ["reported", "scheduled", "in_progress"] as const) {
      expect(canTransitionMaintenance(s, "cancelled")).toBe(true);
    }
    expect(canTransitionMaintenance("completed", "cancelled")).toBe(false);
  });

  it("treats closed and cancelled as finished", () => {
    expect(isMaintenanceOpen("closed")).toBe(false);
    expect(isMaintenanceOpen("cancelled")).toBe(false);
    expect(allowedMaintenanceTransitions("closed")).toEqual([]);
  });
});

describe("offline drafts", () => {
  it("only a synced draft counts as server-confirmed", () => {
    expect(isServerConfirmed("synced")).toBe(true);
    for (const s of ["draft", "queued", "syncing", "failed", "conflict"] as const) {
      expect(isServerConfirmed(s)).toBe(false);
    }
  });
});

describe("custody vs ownership", () => {
  it("temporary handover and ownership transfer have distinct labels", () => {
    expect(MOVEMENT_TYPE.temporary_handover.label).not.toBe(MOVEMENT_TYPE.ownership_transfer.label);
    expect(MOVEMENT_TYPE.ownership_transfer.label).toMatch(/permanent/i);
  });
});
