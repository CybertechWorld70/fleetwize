import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, AlertTriangle, Loader2, RotateCw } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/fleet/facility-scope";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { canEditVehicles } from "@/lib/access";
import { FUEL_TYPES, VEHICLE_CATEGORIES, VEHICLE_CLASSIFICATION_LABEL, VEHICLE_CLASSIFICATIONS } from "@/lib/domain";
import {
  diffVehicle,
  EMPTY_VEHICLE,
  normalizeVin,
  registrationKey,
  validateVehicle,
  type VehicleField,
  type VehicleFormValues,
} from "@/lib/vehicles";
import {
  checkDuplicates,
  registerVehicle,
  updateVehicle,
  type DuplicateMatch,
  type VehicleRecord,
} from "@/lib/vehicles.queries";

const NONE = "__none";

type Props =
  | { mode: "create"; open: boolean; onOpenChange: (o: boolean) => void; defaultFacilityId?: string | undefined }
  | { mode: "edit"; open: boolean; onOpenChange: (o: boolean) => void; vehicle: VehicleRecord };

export function VehicleFormDialog(props: Props) {
  const me = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isEdit = props.mode === "edit";
  const original = isEdit ? props.vehicle.form : null;

  const facilityOptions = useMemo(() => me.facilities.filter((f) => canEditVehicles(me, f.id)), [me]);

  const initial = (): VehicleFormValues => {
    if (props.mode === "edit") return { ...props.vehicle.form };
    const preset =
      props.defaultFacilityId && facilityOptions.some((f) => f.id === props.defaultFacilityId)
        ? props.defaultFacilityId
        : facilityOptions.length === 1
          ? facilityOptions[0]!.id
          : "";
    return { ...EMPTY_VEHICLE, facility_id: preset };
  };

  const [values, setValues] = useState<VehicleFormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<VehicleField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [reason, setReason] = useState("");
  const [serverError, setServerError] = useState<{ message: string; stale: boolean } | null>(null);
  const [dupes, setDupes] = useState<DuplicateMatch[]>([]);
  const [checking, setChecking] = useState(false);

  // Fresh form every time the dialog opens.
  useEffect(() => {
    if (props.open) {
      setValues(initial());
      setTouched({});
      setSubmitted(false);
      setReason("");
      setServerError(null);
      setDupes([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.open]);

  const set = (field: VehicleField, value: string) => setValues((v) => ({ ...v, [field]: value }));
  const blur = (field: VehicleField) => setTouched((t) => ({ ...t, [field]: true }));

  // Duplicate identity is caught before anything is saved (WEB-02). Debounced while typing.
  const regKey = registrationKey(values.registration_number);
  const vinKey = normalizeVin(values.vin);
  const excludeId = isEdit ? props.vehicle.id : undefined;
  useEffect(() => {
    if (!props.open) return;
    if (regKey.length < 2 && vinKey.length < 5) {
      setDupes([]);
      return;
    }
    let cancelled = false;
    setChecking(true);
    const t = window.setTimeout(() => {
      checkDuplicates(values.registration_number, vinKey.length >= 5 ? vinKey : "", excludeId)
        .then((d) => !cancelled && setDupes(d))
        .catch(() => !cancelled && setDupes([]))
        .finally(() => !cancelled && setChecking(false));
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regKey, vinKey, excludeId, props.open]);

  const errors = validateVehicle(values, props.mode);
  const showError = (f: VehicleField) => (submitted || touched[f] ? errors[f] : undefined);
  const diff = original ? diffVehicle(original, values) : null;
  const changedCount = diff ? Object.keys(diff.changes).length : 0;
  const reasonMissing = !!diff?.needsReason && reason.trim().length < 3;
  const hasErrors = Object.keys(errors).length > 0;

  const mutation = useMutation({
    mutationFn: async () => {
      if (props.mode === "create") return { id: await registerVehicle(values), version: 1 };
      const changes = diff?.changes ?? {};
      const version = await updateVehicle({
        vehicleId: props.vehicle.id,
        expectedVersion: props.vehicle.version,
        changes,
        ...(diff?.needsReason ? { reason: reason.trim() } : {}),
      });
      return { id: props.vehicle.id, version };
    },
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      props.onOpenChange(false);
      if (props.mode === "create") {
        toast.success(`${values.registration_number.trim().toUpperCase()} registered`);
        void navigate({ to: "/vehicles/$vehicleId", params: { vehicleId: id } });
      } else {
        toast.success("Vehicle details saved");
      }
    },
    onError: (e) => {
      const err = e as Error & { stale?: boolean };
      setServerError({ message: err.message || "Could not save the vehicle", stale: !!err.stale });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (hasErrors || dupes.length > 0 || reasonMissing || (isEdit && changedCount === 0)) return;
    mutation.mutate();
  }

  const regDupes = dupes.filter((d) => d.field === "registration_number");
  const vinDupes = dupes.filter((d) => d.field === "vin");

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${props.vehicle.form.registration_number}` : "Add vehicle"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Changes are recorded in the vehicle's activity history with your name."
              : "New vehicles start as Registered. Check the vehicle in once it arrives at the facility."}
          </DialogDescription>
        </DialogHeader>

        {!isEdit && facilityOptions.length === 0 ? (
          <Alert>
            <AlertCircle />
            <AlertDescription>
              Your role doesn't allow registering vehicles. Vehicle Admins, Vehicle Managers and System Admins can.
            </AlertDescription>
          </Alert>
        ) : (
          <form id="vehicle-form" onSubmit={onSubmit} className="space-y-6" noValidate>
            <Section title="Identity">
              <Field id="v-reg" label="Registration number" required error={showError("registration_number")}>
                <Input
                  id="v-reg"
                  value={values.registration_number}
                  onChange={(e) => set("registration_number", e.target.value)}
                  onBlur={() => blur("registration_number")}
                  placeholder="e.g. LND-482-KA"
                  className="uppercase"
                  autoComplete="off"
                  aria-invalid={!!showError("registration_number") || regDupes.length > 0}
                />
                <DuplicateNotice matches={regDupes} label="registration number" onNavigate={() => props.onOpenChange(false)} />
              </Field>
              <Field id="v-vin" label="VIN / chassis number" hint="Optional, but must be unique" error={showError("vin")}>
                <Input
                  id="v-vin"
                  value={values.vin}
                  onChange={(e) => set("vin", e.target.value)}
                  onBlur={() => blur("vin")}
                  className="font-mono uppercase"
                  autoComplete="off"
                  aria-invalid={!!showError("vin") || vinDupes.length > 0}
                />
                <DuplicateNotice matches={vinDupes} label="VIN / chassis number" onNavigate={() => props.onOpenChange(false)} />
              </Field>
              <Field id="v-make" label="Make" required error={showError("make")}>
                <Input id="v-make" value={values.make} onChange={(e) => set("make", e.target.value)} onBlur={() => blur("make")} placeholder="e.g. Toyota" />
              </Field>
              <Field id="v-model" label="Model" required error={showError("model")}>
                <Input id="v-model" value={values.model} onChange={(e) => set("model", e.target.value)} onBlur={() => blur("model")} placeholder="e.g. Hilux" />
              </Field>
              <Field id="v-year" label="Model year" error={showError("year")}>
                <Input id="v-year" inputMode="numeric" value={values.year} onChange={(e) => set("year", e.target.value)} onBlur={() => blur("year")} />
              </Field>
              <Field id="v-category" label="Category">
                <OptionSelect id="v-category" value={values.category} options={VEHICLE_CATEGORIES} onChange={(v) => set("category", v)} />
              </Field>
              <Field id="v-colour" label="Colour">
                <Input id="v-colour" value={values.colour} onChange={(e) => set("colour", e.target.value)} />
              </Field>
              <Field id="v-fuel" label="Fuel type">
                <OptionSelect id="v-fuel" value={values.fuel_type} options={FUEL_TYPES} onChange={(v) => set("fuel_type", v)} />
              </Field>
              <Field id="v-class" label="Classification">
                <Select value={values.classification || NONE} onValueChange={(v) => set("classification", v === NONE ? "" : v)}>
                  <SelectTrigger id="v-class">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Not recorded</SelectItem>
                    {VEHICLE_CLASSIFICATIONS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {VEHICLE_CLASSIFICATION_LABEL[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </Section>

            {isEdit ? (
              <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
                Facility, operational status, legal owner and custodian can't be edited here. They change only through
                check-in, handover, return, facility transfer or permanent ownership transfer, so the history stays accurate.
              </p>
            ) : (
              <Section title="Ownership & location">
                <Field id="v-facility" label="Facility" required error={showError("facility_id")}>
                  <Select value={values.facility_id} onValueChange={(v) => set("facility_id", v)}>
                    <SelectTrigger id="v-facility" aria-invalid={!!showError("facility_id")}>
                      <SelectValue placeholder="Choose a facility" />
                    </SelectTrigger>
                    <SelectContent>
                      {facilityOptions.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  id="v-owner"
                  label="Legal owner"
                  required
                  hint="The registered owner — not the person temporarily holding it"
                  error={showError("legal_owner")}
                >
                  <Input id="v-owner" value={values.legal_owner} onChange={(e) => set("legal_owner", e.target.value)} onBlur={() => blur("legal_owner")} />
                </Field>
              </Section>
            )}

            <Section title="Records">
              <Field id="v-odo" label="Odometer (km)" error={showError("odometer_km")}>
                <Input id="v-odo" inputMode="numeric" value={values.odometer_km} onChange={(e) => set("odometer_km", e.target.value)} onBlur={() => blur("odometer_km")} />
              </Field>
              <div className="hidden sm:block" />
              <Field id="v-reg-exp" label="Registration expiry">
                <Input id="v-reg-exp" type="date" value={values.registration_expiry} onChange={(e) => set("registration_expiry", e.target.value)} />
              </Field>
              <Field id="v-ins-exp" label="Insurance expiry">
                <Input id="v-ins-exp" type="date" value={values.insurance_expiry} onChange={(e) => set("insurance_expiry", e.target.value)} />
              </Field>
              <div className="sm:col-span-2">
                <Field id="v-notes" label="Notes">
                  <Textarea id="v-notes" rows={3} value={values.notes} onChange={(e) => set("notes", e.target.value)} />
                </Field>
              </div>
            </Section>

            {diff?.needsReason && (
              <Field
                id="v-reason"
                label="Reason for this change"
                required
                hint="Needed when the registration number or VIN changes, or the odometer goes down"
                error={submitted && reasonMissing ? "Give a short reason" : undefined}
              >
                <Textarea id="v-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
            )}

            {serverError && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription className="space-y-2">
                  <p>{serverError.message}</p>
                  {serverError.stale && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
                        props.onOpenChange(false);
                      }}
                    >
                      <RotateCw /> Load latest details
                    </Button>
                  )}
                </AlertDescription>
              </Alert>
            )}
            {submitted && isEdit && changedCount === 0 && !serverError && (
              <p className="text-sm text-muted-foreground">Nothing has changed yet.</p>
            )}
          </form>
        )}

        <DialogFooter className="items-center">
          {checking && (
            <span className="mr-auto flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Checking for duplicates…
            </span>
          )}
          <Button variant="outline" onClick={() => props.onOpenChange(false)}>
            Cancel
          </Button>
          {(isEdit || facilityOptions.length > 0) && (
            <Button type="submit" form="vehicle-form" disabled={mutation.isPending || dupes.length > 0}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {isEdit ? `Save changes${changedCount ? ` (${changedCount})` : ""}` : "Register vehicle"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="type-eyebrow text-muted-foreground">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="text-danger" aria-label="required">
            {" "}
            *
          </span>
        )}
      </Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

function OptionSelect({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Not recorded</SelectItem>
        {all.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DuplicateNotice({
  matches,
  label,
  onNavigate,
}: {
  matches: DuplicateMatch[];
  label: string;
  onNavigate: () => void;
}) {
  if (matches.length === 0) return null;
  return (
    <div className="rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning" role="alert">
      <p className="flex items-center gap-1.5 font-semibold">
        <AlertTriangle className="size-3.5" /> This {label} is already registered
      </p>
      <ul className="mt-1 space-y-0.5">
        {matches.map((m, i) =>
          m.visible && m.vehicleId ? (
            <li key={i}>
              <Link
                to="/vehicles/$vehicleId"
                params={{ vehicleId: m.vehicleId }}
                className="font-medium underline"
                onClick={onNavigate}
              >
                {m.registration}
              </Link>{" "}
              · {m.makeModel} · {m.facilityName}
            </li>
          ) : (
            <li key={i}>At a facility outside your access. Ask a System Admin before registering it again.</li>
          ),
        )}
      </ul>
    </div>
  );
}
