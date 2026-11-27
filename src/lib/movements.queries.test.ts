import { describe, expect, it } from "vitest";

import { filterMovements, type MovementListItem } from "./movements.queries";

const records: MovementListItem[] = [
  {
    id: "1",
    ref: "MOV-00001",
    vehicleId: "v1",
    registration: "ABC-123",
    type: "temporary_handover",
    facilityId: "facility-a",
    destinationFacilityId: null,
    facilityName: "Lagos Central",
    destinationFacilityName: null,
    fromLabel: "Lagos Central",
    toLabel: "Ada Driver",
    actorName: "Sam Manager",
    occurredAt: "2026-11-01T10:00:00Z",
  },
  {
    id: "2",
    ref: "MOV-00002",
    vehicleId: "v2",
    registration: "XYZ-789",
    type: "facility_transfer",
    facilityId: "facility-a",
    destinationFacilityId: "facility-b",
    facilityName: "Lagos Central",
    destinationFacilityName: "Abuja Depot",
    fromLabel: "Lagos Central",
    toLabel: "Abuja Depot",
    actorName: "Sam Manager",
    occurredAt: "2026-11-02T10:00:00Z",
  },
];

const filters = (overrides: Partial<Parameters<typeof filterMovements>[1]> = {}) => ({
  group: "all" as const,
  search: "",
  inScope: (id: string | null) => id === "facility-a",
  ...overrides,
});

describe("movement register filtering", () => {
  it("keeps temporary custody separate from facility transfers", () => {
    expect(filterMovements(records, filters({ group: "custody" })).map((row) => row.id)).toEqual(["1"]);
    expect(filterMovements(records, filters({ group: "facility" })).map((row) => row.id)).toEqual(["2"]);
  });

  it("shows a transfer to a selected destination facility", () => {
    const visible = filterMovements(records, filters({ inScope: (id) => id === "facility-b" }));
    expect(visible.map((row) => row.id)).toEqual(["2"]);
  });

  it("searches event references, vehicle identifiers and actors without widening scope", () => {
    expect(filterMovements(records, filters({ search: "abc-123" })).map((row) => row.id)).toEqual(["1"]);
    expect(filterMovements(records, filters({ search: "Ada" })).map((row) => row.id)).toEqual(["1"]);
    expect(filterMovements(records, filters({ search: "not present" }))).toEqual([]);
  });
});
