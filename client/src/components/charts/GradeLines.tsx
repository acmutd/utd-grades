import { gradeBars } from "@/lib/grades";
import { formatCount, formatPercent, type Stats } from "@/lib/stats";
import { memo, useMemo, type ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import type { GradeChartOptions } from "./GradeChart";
import { Legend, lineProps, lineStyle, Swatch, useBroughtOut } from "./series";

/** Gray, since it's only there to compare with. */
const AVERAGE = {
  stroke: "var(--field)",
  strokeWidth: 2.5,
  strokeDasharray: "3 6",
  strokeLinecap: "round",
} as const;
/** With more names than this, the tooltip would cover the chart. */
const MOST_NAMES = 8;

interface Point {
  key: string;
  values: number[];
  average: number;
}

interface GradeLinesProps {
  series: { key: string; title: string; stats: Stats }[];
  /** What to compare them with. */
  average: { label: string; stats: Stats } | null;
  options: GradeChartOptions;
  /** Goes next to what the chart is about. */
  action?: ReactNode;
  height: number;
}

/** One curve for each, and one for the average. With several, pressing or pointing at a name brings out its curve. */
export const GradeLines = memo(function GradeLines({
  series,
  average,
  options,
  action,
  height,
}: GradeLinesProps) {
  const { unit } = options;
  const { broughtOut, legend } = useBroughtOut(series);
  // Everyone together always has more students, which says nothing.
  const usual = unit === "share" ? average : null;
  const format = unit === "share" ? formatPercent : formatCount;
  const label = chartLabel(options);

  const points = useMemo((): Point[] => {
    const all = series.map(({ stats }) => gradeBars(stats, options));
    const averages = usual && gradeBars(usual.stats, options);
    return all[0]!.map(({ key }, i) => ({
      key,
      values: all.map((bars) => bars[i]![unit]),
      average: averages?.[i]!.share ?? 0,
    }));
  }, [series, usual, options, unit]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {action}
      </div>
      <figure aria-label={label}>
        <ChartArea style={{ height }}>
          <AreaChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="key"
              interval={0}
              padding={{ left: 14, right: 14 }}
              tickLine={false}
              tick={{ fill: "var(--fg)", fontSize: 13 }}
              axisLine={{ stroke: "var(--muted)" }}
              height={28}
            />
            <YAxis
              width={42}
              tickCount={5}
              allowDecimals={unit === "share"}
              tickFormatter={(value: number) => format(value)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
            />
            <Tooltip
              cursor={{ stroke: "var(--field)" }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 20 }}
              content={({ payload }) => {
                const point = payload[0]?.payload as Point | undefined;
                if (!point) return null;
                const all = series
                  .map((g, i) => ({ key: g.key, title: g.title, value: point.values[i]!, i }))
                  .filter(({ key }) => broughtOut === null || broughtOut === key)
                  .sort((a, b) => b.value - a.value);
                return (
                  <ChartTooltip title={point.key}>
                    {all.slice(0, MOST_NAMES).map(({ title, value, i }) => (
                      <span key={i} className="flex items-center gap-2">
                        <Swatch i={i} />
                        {title}
                        <span className="ml-auto pl-3 tabular-nums">{format(value)}</span>
                      </span>
                    ))}
                    {usual && (
                      <span className="flex items-center gap-2 opacity-75">
                        <AverageSwatch />
                        {usual.label}
                        <span className="ml-auto pl-3 tabular-nums">
                          {formatPercent(point.average)}
                        </span>
                      </span>
                    )}
                    {all.length > MOST_NAMES && (
                      <span className="opacity-75">and {all.length - MOST_NAMES} more</span>
                    )}
                  </ChartTooltip>
                );
              }}
            />
            {usual && (
              <Area
                type="monotone"
                dataKey="average"
                name={usual.label}
                {...AVERAGE}
                fill="none"
                dot={false}
                activeDot={false}
                {...DRAW}
              />
            )}
            {series.map(({ key, title }, i) => (
              <Area
                key={key}
                type="monotone"
                name={title}
                dataKey={(point: Point) => point.values[i]}
                {...lineStyle(i)}
                {...lineProps(key, broughtOut)}
                fill={lineStyle(i).stroke}
                // Filled ones on top of each other would turn into one gray shape.
                fillOpacity={
                  broughtOut === key ? 0.18 : broughtOut === null && series.length <= 3 ? 0.1 : 0
                }
                activeDot={{ r: 4 }}
                {...DRAW}
              />
            ))}
          </AreaChart>
        </ChartArea>
        <div className="sr-only">
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                <th>Grade</th>
                {series.map((g) => (
                  <th key={g.key}>{g.title}</th>
                ))}
                {usual && <th>{usual.label}</th>}
              </tr>
            </thead>
            <tbody>
              {points.map(({ key, values, average }) => (
                <tr key={key}>
                  <th>{key}</th>
                  {values.map((value, i) => (
                    <td key={i}>{format(value)}</td>
                  ))}
                  {usual && <td>{formatPercent(average)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      {usual && (
        <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
          {series.length === 1 && (
            <span className="flex items-center gap-2">
              <Swatch i={0} />
              {series[0]!.title}
            </span>
          )}
          <span className="flex items-center gap-2">
            <AverageSwatch />
            {usual.label}
          </span>
        </p>
      )}
      {series.length > 1 && <Legend {...legend} />}
    </div>
  );
});

/** What the numbers are, for above a chart. */
export function chartLabel({ unit, running }: GradeChartOptions): string {
  const who = unit === "share" ? "Share" : "Students";
  return running ? `${who} who got this grade or better` : `${who} who got each grade`;
}

function AverageSwatch() {
  return (
    <svg aria-hidden width="22" height="6" className="shrink-0">
      <line x1="1.5" x2="20.5" y1="3" y2="3" {...AVERAGE} />
    </svg>
  );
}
