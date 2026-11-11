/**
 * Vehicle form rules shared by the add and edit dialogs. They mirror the database checks in
 * vehicle_validate_fields / vehicle_update (the database stays the authority) so people see
 * problems next to the field before saving. PROVISIONAL rules: P-19 (required fields), P-21 (edit scope).
 */

export interface VehicleFormValues {
  registration_number: string;
  vin: string;
  make: string;
  model: string;
  year: string;
  category: string;
  colour: string;
  fuel_type: string;
  classification: string;
  odometer_km: string;
  legal_owner: string;
  facility_id: string;
  registration_expiry: string;
  insurance_expiry: string;
  notes: string;
}

export type VehicleField = keyof VehicleFormValues;
export type VehicleErrors = Partial<Record<VehicleField, string>>;

export const EMPTY_VEHICLE: VehicleFormValues = {
  registration_number: "",
  vin: "",
  make: "",
  model: "",
  year: "",
  category: "",
  colour: "",
  fuel_type: "",
  classification: "",
  odometer_km: "",
  legal_owner: "",
  facility_id: "",
  registration_expiry: "",
  insurance_expiry: "",
  notes: "",
};

/** Fields the edit form may change. Facility, status, legal owner and custodian only change through movements. */
export const EDITABLE_FIELDS = [
  "registration_number",
  "vin",
  "make",
  "model",
  "year",
  "category",
  "colour",
  "fuel_type",
  "classification",
  "odometer_km",
  "registration_expiry",
  "insurance_expiry",
  "notes",
] as const satisfies readonly VehicleField[];
export type EditableField = (typeof EDITABLE_FIELDS)[number];

export const FIELD_LABEL: Record<VehicleField, string> = {
  registration_number: "Registration number",
  vin: "VIN / chassis number",
  make: "Make",
  model: "Model",
  year: "Model year",
  category: "Category",
  colour: "Colour",
  fuel_type: "Fuel type",
  classification: "Classification",
  odometer_km: "Odometer (km)",
  legal_owner: "Legal owner",
  facility_id: "Facility",
  registration_expiry: "Registration expiry",
  insurance_expiry: "Insurance expiry",
  notes: "Notes",
};

export function normalizeRegistration(s: string) {
  return s.trim().replace(/\s+/g, " ").toUpperCase();
}

/** Matching key: registration numbers are the same vehicle regardless of case, spaces or dashes. */
export function registrationKey(s: string) {
  return s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function normalizeVin(s: string) {
  return s.replace(/\s+/g, "").toUpperCase();
}

const INT = /^\d+$/;

export function validateVehicle(v: VehicleFormValues, mode: "create" | "edit", now = new Date()): VehicleErrors {
  const e: VehicleErrors = {};
  const reg = normalizeRegistration(v.registration_number);
  if (registrationKey(reg).length < 2 || reg.length > 20) e.registration_number = "Enter a valid registration number";
  const vin = normalizeVin(v.vin);
  if (vin && !/^[A-Z0-9]{5,30}$/.test(vin)) e.vin = "Use 5–30 letters or digits";
  if (!v.make.trim()) e.make = "Enter the make";
  else if (v.make.trim().length > 60) e.make = "Keep it under 60 characters";
  if (!v.model.trim()) e.model = "Enter the model";
  else if (v.model.trim().length > 60) e.model = "Keep it under 60 characters";
  if (v.year.trim()) {
    const y = Number(v.year);
    const max = now.getFullYear() + 1;
    if (!INT.test(v.year.trim()) || y < 1950 || y > max) e.year = `Enter a year between 1950 and ${max}`;
  }
  if (v.odometer_km.trim()) {
    const o = Number(v.odometer_km);
    if (!INT.test(v.odometer_km.trim()) || o > 5_000_000) e.odometer_km = "Enter whole kilometres (0–5,000,000)";
  }
  if (mode === "create") {
    if (!v.legal_owner.trim()) e.legal_owner = "Enter the legal owner";
    else if (v.legal_owner.trim().length > 120) e.legal_owner = "Keep it under 120 characters";
    if (!v.facility_id) e.facility_id = "Choose a facility";
  }
  return e;
}

type Scalar = string | number | null;

function toValue(field: EditableField, raw: string): Scalar {
  const t = raw.trim();
  switch (field) {
    case "registration_number":
      return normalizeRegistration(raw);
    case "vin":
      return normalizeVin(raw) || null;
    case "year":
    case "odometer_km":
      return t ? Number(t) : null;
    case "make":
    case "model":
      return t;
    default:
      return t || null;
  }
}

/**
 * Changed fields only, in the shape the database expects, plus whether a reason is required
 * (registration number or VIN changed, or the odometer goes down / is cleared).
 */
export function diffVehicle(original: VehicleFormValues, next: VehicleFormValues) {
  const changes: Partial<Record<EditableField, Scalar>> = {};
  for (const f of EDITABLE_FIELDS) {
    const a = toValue(f, original[f]);
    const b = toValue(f, next[f]);
    if (a !== b) changes[f] = b;
  }
  const regChanged = registrationKey(original.registration_number) !== registrationKey(next.registration_number);
  const vinChanged = "vin" in changes;
  const oldOdo = toValue("odometer_km", original.odometer_km);
  const newOdo = toValue("odometer_km", next.odometer_km);
  const odoLowered = typeof oldOdo === "number" && (newOdo === null || (typeof newOdo === "number" && newOdo < oldOdo));
  return { changes, needsReason: regChanged || vinChanged || odoLowered };
}
