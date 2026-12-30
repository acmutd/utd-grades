import {
  correlate,
  describeCorrelation,
  isFew,
  METRICS,
  roundTicks,
  type Metric,
  type MetricKey,
} from "@/lib/compare";
import type { RankedGroup } from "@/lib/rank";
import { pluralize } from "@/lib/stats";
import { usePreference } from "@/lib/usePreference";
import { CartesianGrid, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { Select } from "../ui/select";
import { ChartArea } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import { Legend, seriesColor, useBroughtOut } from "./series";

const KEYS = METRICS.map((m) => m.key);
const SMALLEST = 5;
const BIGGEST = 15;
/** With more names than this, they'd cover each other. */
const MOST_NAMES = 6;

/** Roughly, in pixels. Close enough to tell which names would cover each other. */
const PLOT = { width: 330, height: 240 };
const NAME = { width: 140, height: 17 };

interface Dot {
  group: RankedGroup;
  x: number;
  y: number;
  radius: number;
  /** Position in what's being compared, or -1. */
  series: number;
}

/** Which side of its dot each name goes on, without covering another one. Names that don't fit are left out. */
function placeNames(
  dots: Dot[],
  xTicks: number[],
  yTicks: number[]
): Map<string, "left" | "right"> {
  const scale = (value: number, ticks: number[], size: number) =>
    ((value - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * size;
  const taken: { left: number; top: number }[] = [];
  const sides = new Map<string, "left" | "right">();
  for (const { group, x, y, radius } of dots) {
    const [cx, top] = [scale(x, xTicks, PLOT.width), scale(y, yTicks, PLOT.height)];
    const start = { left: cx - radius - NAME.width, right: cx + radius };
    const side = (
      cx > PLOT.width / 2 ? (["left", "right"] as const) : (["right", "left"] as const)
    ).find(
      (s) =>
        start[s] > -40 &&
        start[s] + NAME.width < PLOT.width + 40 &&
        taken.every(
          (t) => Math.abs(t.top - top) > NAME.height || Math.abs(t.left - start[s]) > NAME.width
        )
    );
    if (!side) continue;
    sides.set(group.key, side);
    taken.push({ left: start[side], top });
  }
  return sides;
}

interface CompareMapProps {
  groups: RankedGroup[];
  everyone: RankedGroup[];
  /** What each one is, like "professor". */
  noun: string;
  onAdd: (key: string) => void;
}

/** Everyone as a dot, placed by two numbers of choice. Pressing one that isn't compared yet adds it. */
export function CompareMap({ groups, everyone, noun, onAdd }: CompareMapProps) {
  const { broughtOut, legend } = useBroughtOut(groups);
  const [wantedX, setX] = usePreference<MetricKey>("mapX", KEYS, "gpa");
  const [wantedY, setY] = usePreference<MetricKey>("mapY", KEYS, "rating");
  // Courses don't have ratings, and some courses have no rated professors.
  const available = METRICS.filter((m) => everyone.filter((g) => m.get(g) !== null).length > 1);
  const pick = (key: MetricKey, fallback: MetricKey): Metric =>
    available.find((m) => m.key === key) ?? METRICS.find((m) => m.key === fallback)!;
  const x = pick(wantedX, "gpa");
  const y = pick(wantedY, "dfw");

  const most = Math.max(...everyone.map((g) => g.stats.graded));
  const dots = everyone
    .flatMap((group): Dot[] => {
      const [left, up] = [x.get(group), y.get(group)];
      if (left === null || up === null || group.stats.graded === 0) return [];
      const radius = SMALLEST + (BIGGEST - SMALLEST) * Math.sqrt(group.stats.graded / most);
      return [
        { group, x: left, y: up, radius, series: groups.findIndex((g) => g.key === group.key) },
      ];
    })
    // Compared ones are drawn last, on top. Smaller ones go on top of bigger ones.
    .sort((a, b) => Number(a.series >= 0) - Number(b.series >= 0) || b.radius - a.radius);
  const r = x === y ? null : correlate(dots.filter((d) => !isFew(d.group)).map((d) => [d.x, d.y]));
  const xTicks = roundTicks(dots.map((d) => d.x));
  const yTicks = roundTicks(dots.map((d) => d.y));
  const compared = dots.filter((d) => d.series >= 0);
  const sides =
    compared.length > MOST_NAMES
      ? new Map<string, "left" | "right">()
      : placeNames(compared, xTicks, yTicks);
  const left = groups.filter((g) => !dots.some((d) => d.group.key === g.key));
  const options = available.map(({ key, label }) => ({ value: key, label }));
  const label = `${noun[0]!.toUpperCase()}${noun.slice(1)}s by ${x.label} and ${y.label}`;

  function draw({ cx = 0, cy = 0, payload }: { cx?: number; cy?: number; payload?: Dot }) {
    if (!payload) return <g />;
    const { group, series, radius } = payload;
    const compared = series >= 0;
    const faded = broughtOut !== null && broughtOut !== group.key;
    const named = broughtOut === group.key || (!faded && sides.has(group.key));
    const toLeft =
      (sides.get(group.key) ??
        (payload.x > (xTicks[0]! + xTicks.at(-1)!) / 2 ? "left" : "right")) === "left";
    return (
      <g
        className={compared ? undefined : "cursor-pointer"}
        onClick={compared ? undefined : () => onAdd(group.key)}
        opacity={faded ? 0.25 : 1}
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={compared ? seriesColor(series) : "var(--muted)"}
          fillOpacity={compared ? 0.9 : 0.35}
          stroke="var(--card)"
          strokeWidth={1.5}
        />
        {named && (
          <text
            x={toLeft ? cx - radius - 5 : cx + radius + 5}
            y={cy + 4}
            textAnchor={toLeft ? "end" : "start"}
            fill="var(--fg)"
            stroke="var(--card)"
            strokeWidth={4}
            paintOrder="stroke"
            fontSize={13}
            fontWeight={600}
            className="pointer-events-none"
          >
            {group.title}
          </text>
        )}
      </g>
    );
  }

  const axis = { type: "number", interval: 0, tickLine: false } as const;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Select
          small
          aria-label="Up and down"
          value={y.key}
          onValueChange={(v) => setY(v as MetricKey)}
          options={options}
        />
        against
        <Select
          small
          aria-label="Left to right"
          value={x.key}
          onValueChange={(v) => setX(v as MetricKey)}
          options={options}
        />
      </div>
      {r !== null && (
        <p className="mb-2 text-sm">
          {describeCorrelation(r)}
          <span className="text-muted"> (r = {r.toFixed(2)})</span>
        </p>
      )}
      <figure aria-label={label}>
        <ChartArea style={{ height: 320 }}>
          <ScatterChart margin={{ top: 14, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="var(--line)" />
            <XAxis
              {...axis}
              dataKey="x"
              domain={[xTicks[0]!, xTicks.at(-1)!]}
              ticks={xTicks}
              padding={{ left: 16, right: 16 }}
              tickFormatter={x.format}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
              axisLine={{ stroke: "var(--muted)" }}
              height={28}
            />
            <YAxis
              {...axis}
              dataKey="y"
              domain={[yTicks[0]!, yTicks.at(-1)!]}
              ticks={yTicks}
              width={46}
              padding={{ top: 12, bottom: 12 }}
              tickFormatter={y.format}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
              axisLine={false}
            />
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 20 }}
              content={({ payload }) => {
                const dot = payload[0]?.payload as Dot | undefined;
                return dot ? (
                  <ChartTooltip title={dot.group.title}>
                    {[...new Set([y, x])].map((m) => (
                      <span key={m.key} className="block">
                        {m.label}: {m.format(m.get(dot.group)!)}
                      </span>
                    ))}
                    <span className="block opacity-75">
                      {pluralize(dot.group.stats.graded, "grade")}
                      {dot.series < 0 && " · Press to compare"}
                    </span>
                  </ChartTooltip>
                ) : null;
              }}
            />
            <Scatter data={dots} shape={draw} isAnimationActive={false} />
          </ScatterChart>
        </ChartArea>
        <div className="sr-only">
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                <th>Name</th>
                <th>{x.label}</th>
                <th>{y.label}</th>
              </tr>
            </thead>
            <tbody>
              {dots.map((dot) => (
                <tr key={dot.group.key}>
                  <th>{dot.group.title}</th>
                  <td>{x.format(dot.x)}</td>
                  <td>{y.format(dot.y)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <p className="mt-1 text-sm text-muted">
        Bigger dots have more grades. Press a gray one to compare it too.
        {left.length > 0 &&
          ` Not shown, since there's not enough data: ${left.map((g) => g.title).join(", ")}.`}
      </p>
      <Legend {...legend} dots />
    </div>
  );
}
