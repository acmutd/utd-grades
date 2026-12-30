import type { ReactNode } from "react";

/**
 * What a chart is about, and the switch between bars and lines if there's no room for it higher up. It's not part of the
 * charts, so that the switch is still there after changing to the other one, and can slide.
 */
export function ChartHeading({ label, action }: { label: string; action: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <p key={label} className="animate-[fade-in_300ms] text-sm text-muted">
        {label}
      </p>
      {action}
    </div>
  );
}
