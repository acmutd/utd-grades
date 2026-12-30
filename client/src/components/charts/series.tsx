import { ChartTooltip } from "./ChartTooltip";

const COLORS = 8;
/** With more than this, they'd be too hard to tell apart. */
export const hasColors = (count: number) => count <= COLORS;
export const seriesColor = (i: number) => `var(--series-${(i % COLORS) + 1})`;

/** Gray, since it's only there to compare with. */
export const AVERAGE = {
  stroke: "var(--field)",
  strokeWidth: 2.5,
  strokeDasharray: "3 6",
  strokeLinecap: "round",
} as const;

/** Ties the average to its line, or to the bars behind the others. */
export function AverageSwatch({ bar = false }: { bar?: boolean }) {
  if (bar) return <i aria-hidden className="size-3 shrink-0 rounded-[3px] bg-(--average)" />;
  return (
    <svg aria-hidden width="22" height="6" className="shrink-0">
      <line x1="1.5" x2="20.5" y1="3" y2="3" {...AVERAGE} />
    </svg>
  );
}

/** The square that ties a name to its bars or line. */
export function Swatch({ color }: { color: number }) {
  return (
    <i
      aria-hidden
      className="size-3 shrink-0 rounded-[3px]"
      style={{ background: seriesColor(color) }}
    />
  );
}

/** With more names than this, the tooltip would cover the chart. */
const MOST_NAMES = 8;

interface SeriesTooltipProps {
  title: string;
  rows: { title: string; color: number; value: number }[];
  average: { label: string; value: number } | null;
  format: (value: number) => string;
}

/** Everyone's number for one grade, from high to low. */
export function SeriesTooltip({ title, rows, average, format }: SeriesTooltipProps) {
  return (
    <ChartTooltip title={title}>
      {rows
        .toSorted((a, b) => b.value - a.value)
        .slice(0, MOST_NAMES)
        .map(({ title, color, value }) => (
          <span key={color} className="flex items-center gap-2">
            {hasColors(rows.length) && <Swatch color={color} />}
            {title}
            <span className="ml-auto pl-3 tabular-nums">{format(value)}</span>
          </span>
        ))}
      {average && (
        <span className="flex items-center gap-2 opacity-75">
          <AverageSwatch />
          {average.label}
          <span className="ml-auto pl-3 tabular-nums">{format(average.value)}</span>
        </span>
      )}
      {rows.length > MOST_NAMES && (
        <span className="opacity-75">and {rows.length - MOST_NAMES} more</span>
      )}
    </ChartTooltip>
  );
}
