import type { GradeChartOptions } from "@/lib/chartOptions";
import { hasColors } from "@/lib/compare";
import { barName, gradeBars } from "@/lib/grades";
import { formatCount, formatPercent, type Stats } from "@/lib/stats";
import { memo, useMemo } from "react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis, type DotProps } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { AVERAGE, seriesColor, SeriesTooltip } from "./series";

export interface Series {
  key: string;
  title: string;
  stats: Stats;
  /** Which of the chart's colors it has. */
  color: number;
}

interface Point {
  key: string;
  values: number[];
  average: number;
}

// The same function every time, or the chart would think there's something new to draw.
const readers: ((point: Point) => number)[] = [];
const readValue = (i: number) => (readers[i] ??= (point) => point.values[i]!);

/** How long it takes to move to another grade. The point, the line through it and the tooltip do so together. */
const MOVE_MS = 200;
const moveTo = (x: number, y: number) => ({
  transform: `translate(${x}px, ${y}px)`,
  transition: `transform ${MOVE_MS}ms ease-out`,
});

const movingDot = ({ cx = 0, cy = 0, fill }: DotProps) => (
  <circle r={4.5} fill={typeof fill === "string" ? fill : undefined} stroke="#fff" strokeWidth={2} style={moveTo(cx, cy)} />
);

/** Where the mouse is. The chart passes the points. */
function MovingLine({ points }: { points?: { x: number; y: number }[] }) {
  const [top, bottom] = points ?? [];
  if (!top || !bottom) return null;
  return (
    <line
      y1={top.y}
      y2={bottom.y}
      stroke="var(--field)"
      pointerEvents="none"
      className="animate-[fade-in_150ms]"
      style={moveTo(top.x, 0)}
    />
  );
}

interface GradeLinesProps {
  series: Series[];
  /** What to compare them with. */
  average: { label: string; stats: Stats } | null;
  options: GradeChartOptions;
  /** The key of the one that stands out. */
  broughtOut?: string | null;
  height: number;
}

/** One curve for each, and one for the average. */
export const GradeLines = memo(function GradeLines({
  series,
  average,
  options,
  broughtOut = null,
  height,
}: GradeLinesProps) {
  const { unit } = options;
  // Everyone together always has more students, which says nothing.
  const usual = unit === "share" ? average : null;
  const format = unit === "share" ? formatPercent : formatCount;
  const label = chartLabel(options);
  // With too many for colors, only the one that's brought out has one.
  const lineColor = (key: string, color: number) =>
    hasColors(series.length) ? seriesColor(color) : broughtOut === key ? seriesColor(0) : "var(--muted)";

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
      <figure aria-label={label}>
        <ChartArea
          height={height}
          // For when one is brought out.
          className="[&_path]:transition-[stroke-opacity,stroke-width,fill-opacity] [&_path]:duration-200"
        >
          {/* The lines would move from where they were on the page, so with another height they're drawn again. */}
          <AreaChart key={height} data={points} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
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
              cursor={<MovingLine />}
              animationDuration={MOVE_MS}
              animationEasing="ease-out"
              wrapperStyle={{ zIndex: 20 }}
              content={({ payload }) => {
                const point = payload[0]?.payload as Point | undefined;
                if (!point) return null;
                return (
                  <SeriesTooltip
                    title={barName(point.key, options)}
                    rows={series
                      .map(({ key, title, color }, i) => ({ key, title, color, value: point.values[i]! }))
                      .filter(({ key }) => hasColors(series.length) || broughtOut === null || broughtOut === key)}
                    average={usual && { label: usual.label, value: point.average }}
                    format={format}
                  />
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
            {series.map(({ key, title, color }, i) => (
              <Area
                key={key}
                type="monotone"
                name={title}
                dataKey={readValue(i)}
                stroke={lineColor(key, color)}
                strokeWidth={broughtOut === key ? 3.5 : 2}
                strokeOpacity={broughtOut === key ? 1 : broughtOut !== null ? 0.15 : hasColors(series.length) ? 1 : 0.5}
                strokeLinecap="round"
                fill={lineColor(key, color)}
                // Filled ones on top of each other would turn into one gray shape.
                fillOpacity={
                  broughtOut === key ? 0.18 : broughtOut === null && series.length <= 3 ? 0.1 : 0
                }
                activeDot={(broughtOut === null ? hasColors(series.length) : broughtOut === key) && movingDot}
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
    </div>
  );
});

/** What the numbers are, for screen readers. */
export function chartLabel({ unit, running }: GradeChartOptions): string {
  const who = unit === "share" ? "Share" : "Students";
  return running ? `${who} who got this grade or better` : `${who} who got each grade`;
}
