import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { assignableRoles, type FacilityRole } from "@/lib/access";
import { ROLE_LABEL } from "@/lib/domain";
import { inviteUser } from "@/lib/users.functions";

import { PermissionSummary } from "./PermissionSummary";

type Row = { facilityId: string; role: FacilityRole };

export function InviteUserDialog() {
  const me = useMe();
  const queryClient = useQueryClient();
  const invite = useServerFn(inviteUser);
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [makeAdmin, setMakeAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const facilityOptions = useMemo(
    () => me.facilities.filter((f) => assignableRoles(me, f.id).length > 0),
    [me],
  );

  function reset() {
    setFullName("");
    setEmail("");
    setRows(facilityOptions.length === 1 ? [{ facilityId: facilityOptions[0]!.id, role: "vehicle_analyst" }] : []);
    setMakeAdmin(false);
    setError(null);
  }

  const mutation = useMutation({
    mutationFn: () =>
      invite({ data: { fullName, email, assignments: rows, makeSystemAdmin: makeAdmin, origin: window.location.origin } }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      if (res.failures.length) toast.warning(`Saved with problems: ${res.failures.join("; ")}`);
      else if (res.invited) toast.success(`Invitation sent to ${email.trim()}`);
      else toast.success(`${fullName.trim()} already had an account — access updated`);
      setOpen(false);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not send the invitation"),
  });

  const unused = facilityOptions.filter((f) => !rows.some((r) => r.facilityId === f.id));
  const valid = fullName.trim().length >= 2 && /\S+@\S+\.\S+/.test(email) && (rows.length > 0 || makeAdmin);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) reset();
        setOpen(o);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus /> Invite user
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Invite a user</DialogTitle>
          <DialogDescription>
            They'll get an email to set a password. Once accepted they can also sign in with Google using the same address.
          </DialogDescription>
        </DialogHeader>

        <form id="invite-form" onSubmit={onSubmit} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invite-name">Full name</Label>
              <Input id="invite-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Work email</Label>
              <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Facility access</legend>
            <p className="text-xs text-muted-foreground">Facility and role are set separately for each facility.</p>
            {rows.length === 0 && (
              <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">No facility added yet.</p>
            )}
            <ul className="space-y-2">
              {rows.map((r, i) => {
                const roles = assignableRoles(me, r.facilityId);
                const name = me.facilities.find((f) => f.id === r.facilityId)?.name ?? "Facility";
                return (
                  <li key={r.facilityId} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
                    <Select
                      value={r.role}
                      onValueChange={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, role: v as FacilityRole } : x)))}
                    >
                      <SelectTrigger className="h-9 w-44" aria-label={`Role at ${name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map((role) => (
                          <SelectItem key={role} value={role}>
                            {ROLE_LABEL[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${name}`}
                      onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
            {unused.length > 0 && (
              <Select
                value=""
                onValueChange={(id) => setRows([...rows, { facilityId: id, role: "vehicle_analyst" }])}
              >
                <SelectTrigger className="h-9 w-full sm:w-64" aria-label="Add facility">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Plus className="size-4" /> Add facility
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {unused.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </fieldset>

          {me.isSystemAdmin && (
            <label className="flex items-start justify-between gap-4 rounded-lg border px-4 py-3">
              <span>
                <span className="block text-sm font-medium">Make System Admin</span>
                <span className="block text-xs text-muted-foreground">Access to every facility and all administration.</span>
              </span>
              <Switch checked={makeAdmin} onCheckedChange={setMakeAdmin} aria-label="Make System Admin" />
            </label>
          )}

          <PermissionSummary roles={[...(makeAdmin ? (["system_admin"] as const) : []), ...rows.map((r) => r.role)]} />

          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="invite-form" disabled={!valid || mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" />} Send invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
