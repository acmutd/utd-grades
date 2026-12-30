import type { ReactNode } from "react";
import type { ChartType } from "./chartType";
import type { GradeChartOptions } from "./GradeChart";
import { AverageSwatch, Swatch } from "./series";

interface ChartHeadingProps {
  type: ChartType;
  options: GradeChartOptions;
  /** Whose line it is, if it's only one. */
  line?: string | undefined;
  /** What the dashed line or the gray bars are. */
  average?: string | undefined;
  /** The switch between bars and lines, if there's no room for it higher up. */
  action: ReactNode;
}

/**
 * What's in a chart. The numbers explain themselves, unless they're not the usual ones. It's not part of the charts, so
 * that the switch is still there after changing to the other one, and can slide.
 */
export function ChartHeading({ type, options, line, average, action }: ChartHeadingProps) {
  const unusual = options.running
    ? "This grade or better"
    : options.unit === "count"
    ? "Number of students"
    : null;
  if (!line && !average && !unusual && !action) return null;
  return (
    <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {unusual && <Key>{unusual}</Key>}
        {line && (
          <Key>
            <Swatch color={0} />
            {line}
          </Key>
        )}
        {average && (
          <Key>
            <AverageSwatch bar={type === "bars"} />
            {average}
          </Key>
        )}
      </div>
      {action}
    </div>
  );
}

function Key({ children }: { children: ReactNode }) {
  return <span className="flex animate-[fade-in_300ms] items-center gap-2">{children}</span>;
}
