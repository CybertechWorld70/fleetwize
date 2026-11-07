/**
 * MILESTONE 1 SAMPLE DATA — illustrative only, for design review.
 * Replaced by live Lovable Cloud records in Milestone 2+. Never add figures here
 * that imply approved KPIs or targets.
 */
import type {
  AccountStatus,
  MaintenanceStatus,
  MovementType,
  OperationalStatus,
  Priority,
  Role,
  SyncState,
} from "./domain";

export interface SampleFacility {
  id: string;
  code: string;
  name: string;
  location: string;
  active: boolean;
}

export interface SampleVehicle {
  id: string;
  registration: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  facilityId: string;
  status: OperationalStatus;
  legalOwner: string;
  custodian: string | null;
  lastMovementAt: string;
}

export interface SampleMovement {
  id: string;
  ref: string;
  vehicleId: string;
  type: MovementType;
  from: string;
  to: string;
  actor: string;
  facilityId: string;
  at: string;
}

export interface SampleMaintenance {
  id: string;
  ref: string;
  vehicleId: string;
  title: string;
  category: string;
  priority: Priority;
  status: MaintenanceStatus;
  assignee: string | null;
  targetDate: string | null;
  updatedAt: string;
  facilityId: string;
}

export interface SampleUser {
  id: string;
  name: string;
  email: string;
  status: AccountStatus;
  lastActive: string;
  assignments: { facilityId: string; role: Role }[];
}

export interface SampleAudit {
  id: string;
  actor: string;
  action: string;
  record: string;
  facilityId: string | null;
  at: string;
  outcome: "success" | "denied" | "failed";
}

export interface SampleDraft {
  id: string;
  vehicleReg: string;
  action: MovementType;
  createdAt: string;
  state: SyncState;
  note?: string;
}

export const SAMPLE_FACILITIES: SampleFacility[] = [
  { id: "f0000000-0000-4000-8000-000000000001", code: "LAG-01", name: "Lagos Central", location: "Ikeja, Lagos", active: true },
  { id: "f0000000-0000-4000-8000-000000000002", code: "ABJ-01", name: "Abuja Depot", location: "Idu, Abuja", active: true },
  { id: "f0000000-0000-4000-8000-000000000003", code: "PHC-01", name: "Port Harcourt Yard", location: "Trans-Amadi, Rivers", active: true },
];

export const SAMPLE_VEHICLES: SampleVehicle[] = [
  { id: "veh-1042", registration: "LND-482-KA", vin: "JTDBR32E720045821", make: "Toyota", model: "Hilux", year: 2022, facilityId: "f0000000-0000-4000-8000-000000000001", status: "in_facility", legalOwner: "MAX Mobility Ltd", custodian: null, lastMovementAt: "2026-11-07T09:42:00Z" },
  { id: "veh-1043", registration: "KJA-219-XB", vin: "MR0FZ29G301234567", make: "Toyota", model: "Hiace", year: 2021, facilityId: "f0000000-0000-4000-8000-000000000001", status: "in_custody", legalOwner: "MAX Mobility Ltd", custodian: "Samuel Ade", lastMovementAt: "2026-11-07T08:15:00Z" },
  { id: "veh-1044", registration: "APP-771-LG", vin: "WDB9066331S445566", make: "Mercedes-Benz", model: "Sprinter", year: 2020, facilityId: "f0000000-0000-4000-8000-000000000001", status: "in_facility", legalOwner: "MAX Mobility Ltd", custodian: null, lastMovementAt: "2026-11-05T14:20:00Z" },
  { id: "veh-1045", registration: "ABC-904-FC", vin: "KMHCT41DAEU556677", make: "Hyundai", model: "H-1", year: 2023, facilityId: "f0000000-0000-4000-8000-000000000002", status: "in_facility", legalOwner: "MAX Mobility Ltd", custodian: null, lastMovementAt: "2026-11-06T11:05:00Z" },
  { id: "veh-1046", registration: "BWR-338-AB", vin: "JN1TBNT30Z0778899", make: "Nissan", model: "Navara", year: 2019, facilityId: "f0000000-0000-4000-8000-000000000002", status: "in_facility", legalOwner: "MAX Mobility Ltd", custodian: null, lastMovementAt: "2026-11-04T16:40:00Z" },
  { id: "veh-1047", registration: "PHC-112-RV", vin: "MHFXW42G5K2001122", make: "Toyota", model: "Corolla", year: 2020, facilityId: "f0000000-0000-4000-8000-000000000003", status: "in_custody", legalOwner: "MAX Mobility Ltd", custodian: "Fatima Yusuf", lastMovementAt: "2026-11-03T17:10:00Z" },
  { id: "veh-1048", registration: "EPE-650-LA", vin: "LGXCE4CB0N0334455", make: "Kia", model: "K2700", year: 2018, facilityId: "f0000000-0000-4000-8000-000000000003", status: "ownership_transferred", legalOwner: "Delta Haulage Co.", custodian: null, lastMovementAt: "2026-10-28T10:00:00Z" },
  { id: "veh-1049", registration: "GGE-417-KD", vin: "SALGA2EF8EA889900", make: "Ford", model: "Ranger", year: 2024, facilityId: "f0000000-0000-4000-8000-000000000001", status: "registered", legalOwner: "MAX Mobility Ltd", custodian: null, lastMovementAt: "2026-11-07T07:30:00Z" },
];

export const SAMPLE_MOVEMENTS: SampleMovement[] = [
  { id: "m-302", ref: "MOV-302", vehicleId: "veh-1049", type: "check_in", from: "New registration", to: "Lagos Central", actor: "Ifeoma Obi", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T07:30:00Z" },
  { id: "m-301", ref: "MOV-301", vehicleId: "veh-1043", type: "temporary_handover", from: "Lagos Central", to: "Samuel Ade", actor: "Ifeoma Obi", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T08:15:00Z" },
  { id: "m-300", ref: "MOV-300", vehicleId: "veh-1042", type: "return", from: "Chinedu Okeke", to: "Lagos Central", actor: "Tunde Bakare", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T09:42:00Z" },
  { id: "m-299", ref: "MOV-299", vehicleId: "veh-1045", type: "facility_transfer", from: "Lagos Central", to: "Abuja Depot", actor: "Aisha Bello", facilityId: "f0000000-0000-4000-8000-000000000002", at: "2026-11-06T11:05:00Z" },
  { id: "m-298", ref: "MOV-298", vehicleId: "veh-1047", type: "temporary_handover", from: "Port Harcourt Yard", to: "Fatima Yusuf", actor: "Emeka Nwosu", facilityId: "f0000000-0000-4000-8000-000000000003", at: "2026-11-03T17:10:00Z" },
  { id: "m-297", ref: "MOV-297", vehicleId: "veh-1048", type: "ownership_transfer", from: "MAX Mobility Ltd", to: "Delta Haulage Co.", actor: "Aisha Bello", facilityId: "f0000000-0000-4000-8000-000000000003", at: "2026-10-28T10:00:00Z" },
];

export const SAMPLE_MAINTENANCE: SampleMaintenance[] = [
  { id: "wo-118", ref: "WO-118", vehicleId: "veh-1044", title: "Scheduled 60,000 km service", category: "Preventive", priority: "medium", status: "in_progress", assignee: "City Auto Care", targetDate: "2026-11-08", updatedAt: "2026-11-07T10:10:00Z", facilityId: "f0000000-0000-4000-8000-000000000001" },
  { id: "wo-117", ref: "WO-117", vehicleId: "veh-1046", title: "Brake pads worn — front axle", category: "Corrective", priority: "high", status: "scheduled", assignee: null, targetDate: "2026-11-09", updatedAt: "2026-11-06T15:00:00Z", facilityId: "f0000000-0000-4000-8000-000000000002" },
  { id: "wo-116", ref: "WO-116", vehicleId: "veh-1042", title: "Air-conditioning not cooling", category: "Corrective", priority: "low", status: "reported", assignee: null, targetDate: null, updatedAt: "2026-11-06T09:20:00Z", facilityId: "f0000000-0000-4000-8000-000000000001" },
  { id: "wo-115", ref: "WO-115", vehicleId: "veh-1045", title: "Tyre rotation and alignment", category: "Preventive", priority: "low", status: "completed", assignee: "Abuja Fleet Services", targetDate: "2026-11-05", updatedAt: "2026-11-05T13:40:00Z", facilityId: "f0000000-0000-4000-8000-000000000002" },
  { id: "wo-114", ref: "WO-114", vehicleId: "veh-1047", title: "Windscreen replacement", category: "Corrective", priority: "medium", status: "closed", assignee: "PH Glass Works", targetDate: "2026-10-30", updatedAt: "2026-10-31T12:00:00Z", facilityId: "f0000000-0000-4000-8000-000000000003" },
];

export const SAMPLE_USERS: SampleUser[] = [
  { id: "u-1", name: "Aisha Bello", email: "aisha.bello@max.ng", status: "active", lastActive: "2026-11-07T10:30:00Z", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000001", role: "vehicle_manager" }, { facilityId: "f0000000-0000-4000-8000-000000000002", role: "vehicle_manager" }] },
  { id: "u-2", name: "Ifeoma Obi", email: "ifeoma.obi@max.ng", status: "active", lastActive: "2026-11-07T08:16:00Z", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000001", role: "vehicle_analyst" }] },
  { id: "u-3", name: "Tunde Bakare", email: "tunde.bakare@max.ng", status: "active", lastActive: "2026-11-07T09:43:00Z", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000001", role: "vehicle_admin" }, { facilityId: "f0000000-0000-4000-8000-000000000003", role: "vehicle_analyst" }] },
  { id: "u-4", name: "Emeka Nwosu", email: "emeka.nwosu@max.ng", status: "active", lastActive: "2026-11-03T17:12:00Z", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000003", role: "vehicle_analyst" }] },
  { id: "u-5", name: "Grace Eze", email: "grace.eze@max.ng", status: "invited", lastActive: "", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000002", role: "vehicle_analyst" }] },
  { id: "u-6", name: "Admin Desk", email: "sysadmin@max.ng", status: "active", lastActive: "2026-11-07T07:00:00Z", assignments: [{ facilityId: "f0000000-0000-4000-8000-000000000001", role: "system_admin" }] },
];

export const SAMPLE_AUDIT: SampleAudit[] = [
  { id: "a-9", actor: "Ifeoma Obi", action: "Vehicle registered", record: "GGE-417-KD", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T07:30:00Z", outcome: "success" },
  { id: "a-8", actor: "Ifeoma Obi", action: "Temporary handover recorded", record: "MOV-301", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T08:15:00Z", outcome: "success" },
  { id: "a-7", actor: "Emeka Nwosu", action: "Facility transfer attempted", record: "PHC-112-RV", facilityId: "f0000000-0000-4000-8000-000000000003", at: "2026-11-07T08:02:00Z", outcome: "denied" },
  { id: "a-6", actor: "Tunde Bakare", action: "Return recorded", record: "MOV-300", facilityId: "f0000000-0000-4000-8000-000000000001", at: "2026-11-07T09:42:00Z", outcome: "success" },
  { id: "a-5", actor: "Aisha Bello", action: "Role changed", record: "Tunde Bakare", facilityId: "f0000000-0000-4000-8000-000000000003", at: "2026-11-06T12:00:00Z", outcome: "success" },
  { id: "a-4", actor: "Unknown", action: "Sign-in", record: "—", facilityId: null, at: "2026-11-06T06:41:00Z", outcome: "failed" },
];

export const SAMPLE_DRAFTS: SampleDraft[] = [
  { id: "d-3", vehicleReg: "LND-482-KA", action: "temporary_handover", createdAt: "2026-11-07T10:48:00Z", state: "queued" },
  { id: "d-2", vehicleReg: "KJA-219-XB", action: "return", createdAt: "2026-11-07T10:20:00Z", state: "conflict", note: "Vehicle already returned by Tunde Bakare at 10:58." },
  { id: "d-1", vehicleReg: "APP-771-LG", action: "check_in", createdAt: "2026-11-07T07:02:00Z", state: "synced" },
];

export function facilityName(id: string | null | undefined): string {
  if (!id) return "—";
  return SAMPLE_FACILITIES.find((f) => f.id === id)?.name ?? "Unknown facility";
}

export function vehicleById(id: string): SampleVehicle | undefined {
  return SAMPLE_VEHICLES.find((v) => v.id === id);
}
