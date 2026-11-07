import { describe, expect, it } from "vitest";

import {
  allowedMaintenanceTransitions,
  canTransitionMaintenance,
  isMaintenanceOpen,
  isServerConfirmed,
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
