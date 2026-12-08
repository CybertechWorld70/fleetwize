import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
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
import {
  parseOdometer,
  validateFacilityTransfer,
  validateHandover,
  type MovementActionKind,
} from "@/lib/movements";
import {
  recordCheckIn,
  recordFacilityTransfer,
  recordReturn,
  recordTemporaryHandover,
} from "@/lib/movements.queries";
import type { VehicleRecord } from "@/lib/vehicles.queries";

type RoutineKind = Exclude<MovementActionKind, "ownership_transfer">;

const COPY: Record<RoutineKind, { title: string; description: string; submit: string; success: string }> = {
  check_in: {
    title: "Check vehicle into facility",
    description: "Marks the vehicle as present in its assigned facility so it is ready for operations.",
    submit: "Record check-in",
    success: "Vehicle checked in",
  },
  temporary_handover: {
    title: "Record temporary handover",
    description: "Hands temporary custody to a named custodian. Legal ownership does not change.",
    submit: "Record temporary handover",
    success: "Temporary handover recorded",
  },
  return: {
    title: "Record return to facility",
    description: "Ends temporary custody and returns the vehicle to its facility.",
    submit: "Record return",
    success: "Vehicle returned to facility",
  },
  facility_transfer: {
    title: "Transfer to another facility",
    description: "Moves this vehicle's assigned facility and records an append-only facility transfer event.",
    submit: "Record facility transfer",
    success: "Facility transfer recorded",
  },
};

export function MovementActionDialog({
  kind,
  open,
  onOpenChange,
  vehicle,
}: {
  kind: RoutineKind | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleRecord;
}) {
  const qc = useQueryClient();
  const destinations = useQuery({ queryKey: ["movement-destinations", vehicle.facilityId], enabled: open && kind === "facility_transfer", queryFn: async () => { const { data, error } = await supabase.rpc("movement_destinations", { _source_facility: vehicle.facilityId }); if (error) throw error; return data; } });
  const [custodianName, setCustodianName] = useState("");
  const [custodianPhone, setCustodianPhone] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [destinationFacilityId, setDestinationFacilityId] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [reason, setReason] = useState("");
  const [conditionNote, setConditionNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<{ message: string; stale?: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [txnId, setTxnId] = useState("");

  const destinationOptions = destinations.data ?? [];

  useEffect(() => {
    if (!open || !kind) return;
    setCustodianName("");
    setCustodianPhone("");
    setExpectedReturn("");
    setDestinationFacilityId("");
    setOdometerKm(vehicle.form.odometer_km);
    setReason("");
    setConditionNote("");
    setErrors({});
    setSubmitError(null);
    setTxnId(crypto.randomUUID());
  }, [open, kind, vehicle.id, vehicle.version]);

  if (!kind) return null;
  const copy = COPY[kind];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!kind) return;
    setSubmitError(null);

    let nextErrors: Record<string, string> = {};
    if (kind === "temporary_handover") {
      nextErrors = validateHandover({ custodianName, custodianPhone, reason, odometerKm });
    } else if (kind === "facility_transfer") {
      nextErrors = validateFacilityTransfer({
        currentFacilityId: vehicle.facilityId,
        destinationFacilityId,
        reason,
        odometerKm,
      });
    } else {
      const odo = parseOdometer(odometerKm);
      if (odo.error) nextErrors["odometerKm"] = odo.error;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const odoVal = parseOdometer(odometerKm).value;
    setSubmitting(true);
    try {
      const base = {
        vehicleId: vehicle.id,
        expectedVersion: vehicle.version,
        odometerKm: odoVal,
        ...(conditionNote.trim() ? { conditionNote: conditionNote.trim() } : {}),
        clientTxnId: txnId,
      };
      if (kind === "check_in") {
        await recordCheckIn({ ...base, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      } else if (kind === "temporary_handover") {
        await recordTemporaryHandover({
          ...base,
          custodianName: custodianName.trim(),
          custodianPhone: custodianPhone.trim(),
          reason: reason.trim(),
          ...(expectedReturn ? { expectedReturnAt: new Date(expectedReturn).toISOString() } : {}),
        });
      } else if (kind === "return") {
        await recordReturn({ ...base, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      } else {
        await recordFacilityTransfer({ ...base, destinationFacilityId, reason: reason.trim() });
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vehicles", vehicle.id] }),
        qc.invalidateQueries({ queryKey: ["vehicles"] }),
        qc.invalidateQueries({ queryKey: ["movements"] }),
      ]);
      toast.success(copy.success);
      onOpenChange(false);
    } catch (err) {
      const eObj = err as Error & { stale?: boolean };
      setSubmitError({ message: eObj.message || "Couldn't record movement", stale: eObj.stale === true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            {vehicle.form.registration_number} · {vehicle.facilityName}. {copy.description}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {kind === "return" && vehicle.custodianName && (
            <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              Returning from <span className="font-medium">{vehicle.custodianName}</span>
              {vehicle.custodianPhone && <span className="text-muted-foreground"> ({vehicle.custodianPhone})</span>}
            </div>
          )}

          {kind === "temporary_handover" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mov-custodian-name">Receiving custodian *</Label>
                  <Input id="mov-custodian-name" value={custodianName} onChange={(e) => setCustodianName(e.target.value)} placeholder="Full name" />
                  {errors["custodianName"] && <p className="text-xs text-danger">{errors["custodianName"]}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mov-custodian-phone">Custodian phone *</Label>
                  <Input id="mov-custodian-phone" value={custodianPhone} onChange={(e) => setCustodianPhone(e.target.value)} placeholder="+234 800 000 0000" />
                  {errors["custodianPhone"] && <p className="text-xs text-danger">{errors["custodianPhone"]}</p>}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mov-expected-return">Expected return (optional)</Label>
                <Input id="mov-expected-return" type="datetime-local" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
              </div>
            </>
          )}

          {kind === "facility_transfer" && (
            <div className="space-y-1.5">
              <Label htmlFor="mov-dest-facility">Destination facility *</Label>
              {destinationOptions.length === 0 ? (
                <p className="rounded-lg border px-3 py-2 text-xs text-muted-foreground">
                  {destinations.isPending ? "Loading destination facilities…" : destinations.isError ? "Couldn't load destination facilities. Close and try again." : "No other active destination facilities."}
                </p>
              ) : (
                <Select value={destinationFacilityId} onValueChange={setDestinationFacilityId}>
                  <SelectTrigger id="mov-dest-facility">
                    <SelectValue placeholder="Choose destination facility" />
                  </SelectTrigger>
                  <SelectContent>
                    {destinationOptions.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name} ({f.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {errors["destinationFacilityId"] && <p className="text-xs text-danger">{errors["destinationFacilityId"]}</p>}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mov-reason">
              {kind === "temporary_handover" || kind === "facility_transfer" ? "Reason *" : "Notes / reason (optional)"}
            </Label>
            <Input
              id="mov-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={kind === "temporary_handover" ? "e.g. Regional inspection run" : "Brief explanation"}
            />
            {errors["reason"] && <p className="text-xs text-danger">{errors["reason"]}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mov-odo">Odometer (km)</Label>
              <Input id="mov-odo" inputMode="numeric" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} placeholder="Whole km" />
              {errors["odometerKm"] && <p className="text-xs text-danger">{errors["odometerKm"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mov-condition">Condition note</Label>
              <Textarea id="mov-condition" rows={2} value={conditionNote} onChange={(e) => setConditionNote(e.target.value)} placeholder="Visible condition, fuel level, keys..." />
            </div>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-2">
                <p>{submitError.message}</p>
                {submitError.stale && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void qc.invalidateQueries({ queryKey: ["vehicles", vehicle.id] });
                      onOpenChange(false);
                    }}
                  >
                    Reload latest vehicle state
                  </Button>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || (kind === "facility_transfer" && destinationOptions.length === 0)}>
              {submitting ? "Saving…" : copy.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}