import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import { MOVEMENT_TYPE } from "@/lib/domain";
import { parseOdometer, validateOwnershipTransfer, validateReversal } from "@/lib/movements";
import { recordOwnershipTransfer, reverseMovement } from "@/lib/movements.queries";
import type { VehicleMovement, VehicleRecord } from "@/lib/vehicles.queries";

export function OwnershipTransferDialog({
  open,
  onOpenChange,
  vehicle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleRecord;
}) {
  const qc = useQueryClient();
  const [newOwner, setNewOwner] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [reason, setReason] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [conditionNote, setConditionNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<{ message: string; stale?: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [txnId, setTxnId] = useState("");

  useEffect(() => {
    if (!open) return;
    setNewOwner("");
    setEffectiveDate(new Date().toISOString().slice(0, 10));
    setReason("");
    setOdometerKm(vehicle.form.odometer_km);
    setConditionNote("");
    setConfirmed(false);
    setErrors({});
    setSubmitError(null);
    setTxnId(crypto.randomUUID());
  }, [open, vehicle.id, vehicle.version]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const nextErrors = validateOwnershipTransfer({
      currentOwner: vehicle.legalOwner,
      newOwner,
      effectiveDate,
      reason,
      odometerKm,
      confirmed,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await recordOwnershipTransfer({
        vehicleId: vehicle.id,
        expectedVersion: vehicle.version,
        newOwner: newOwner.trim(),
        effectiveDate,
        reason: reason.trim(),
        odometerKm: parseOdometer(odometerKm).value,
        ...(conditionNote.trim() ? { conditionNote: conditionNote.trim() } : {}),
        clientTxnId: txnId,
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vehicles", vehicle.id] }),
        qc.invalidateQueries({ queryKey: ["vehicles"] }),
        qc.invalidateQueries({ queryKey: ["movements"] }),
      ]);
      toast.success("Permanent ownership transfer recorded");
      onOpenChange(false);
    } catch (err) {
      const eObj = err as Error & { stale?: boolean };
      setSubmitError({ message: eObj.message || "Couldn't record ownership transfer", stale: eObj.stale === true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Authorise permanent ownership transfer</DialogTitle>
          <DialogDescription>
            Changes the legal owner of {vehicle.form.registration_number} and marks the vehicle as Ownership transferred.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>
            This is a <strong>permanent legal ownership transfer</strong>, not a temporary handover. Current legal owner:{" "}
            <strong>{vehicle.legalOwner}</strong>.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="own-new">New legal owner *</Label>
              <Input id="own-new" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} placeholder="Company or person" />
              {errors["newOwner"] && <p className="text-xs text-danger">{errors["newOwner"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="own-date">Effective date *</Label>
              <Input id="own-date" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
              {errors["effectiveDate"] && <p className="text-xs text-danger">{errors["effectiveDate"]}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="own-reason">Authorisation reason *</Label>
            <Input id="own-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Disposal sale agreement #402" />
            {errors["reason"] && <p className="text-xs text-danger">{errors["reason"]}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="own-odo">Odometer (km)</Label>
              <Input id="own-odo" inputMode="numeric" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} />
              {errors["odometerKm"] && <p className="text-xs text-danger">{errors["odometerKm"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="own-note">Condition note</Label>
              <Textarea id="own-note" rows={2} value={conditionNote} onChange={(e) => setConditionNote(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="flex items-start gap-2.5 text-sm">
              <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />
              <span>I confirm I am authorising a permanent transfer of legal ownership, not a temporary custody handover.</span>
            </label>
            {errors["confirmed"] && <p className="text-xs text-danger">{errors["confirmed"]}</p>}
          </div>
          {submitError && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>{submitError.message}</p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Authorising…" : "Authorise permanent transfer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReversalDialog({
  movement,
  open,
  onOpenChange,
  vehicle,
}: {
  movement: VehicleMovement | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleRecord;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [txnId, setTxnId] = useState("");

  useEffect(() => {
    if (!open || !movement) return;
    setReason("");
    setError(null);
    setSubmitError(null);
    setTxnId(crypto.randomUUID());
  }, [open, movement?.id]);

  if (!movement) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!movement) return;
    setSubmitError(null);
    const validationError = validateReversal(reason);
    setError(validationError);
    if (validationError) return;

    setSubmitting(true);
    try {
      await reverseMovement({
        movementId: movement.id,
        expectedVersion: vehicle.version,
        reason: reason.trim(),
        clientTxnId: txnId,
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vehicles", vehicle.id] }),
        qc.invalidateQueries({ queryKey: ["vehicles"] }),
        qc.invalidateQueries({ queryKey: ["movements"] }),
      ]);
      toast.success(`Reversed ${movement.ref}`);
      onOpenChange(false);
    } catch (err) {
      setSubmitError((err as Error).message || "Couldn't reverse movement");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reverse movement {movement.ref}</DialogTitle>
          <DialogDescription>
            Original events are never edited or deleted. Reversing records a new linked reversal event and restores the vehicle's previous state.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs">
          <p className="font-medium">
            {MOVEMENT_TYPE[movement.type].label}: {movement.fromLabel} → {movement.toLabel}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rev-reason">Reason for reversal *</Label>
            <Textarea
              id="rev-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this movement is being reversed"
            />
            {error && <p className="text-xs text-danger">{error}</p>}
          </div>
          {submitError && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>{submitError}</p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={submitting}>
              {submitting ? "Reversing…" : "Record reversal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}