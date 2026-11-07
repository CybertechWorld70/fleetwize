import { FlaskConical } from "lucide-react";

/** Shown wherever Milestone 1 sample records appear. Removed once live data is connected. */
export function SampleDataNotice({ milestone }: { milestone: string }) {
  return (
    <div className="sample-stripe flex items-start gap-2.5 rounded-lg border border-warning/30 px-3.5 py-2.5 text-xs text-warning">
      <FlaskConical className="mt-px size-4 shrink-0" />
      <p>
        <span className="font-semibold">Sample data for design review.</span> These records are
        illustrative and will be replaced with live records in {milestone}.
      </p>
    </div>
  );
}
