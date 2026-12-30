import { overTime, TIME_METRICS, type TimeMetric, type TimePoint } from "@/lib/compare";
import type { Missing } from "@/lib/grades";
import type { RankedGroup } from "@/lib/rank";
import { semesterLabel } from "@/lib/stats";
import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import { Legend, lineProps, lineStyle, Swatch, useBroughtOut } from "./series";

const SEASONS = { Spring: "Sp", Summer: "Su", Fall: "Fa" } as const;
/** Like "Fa 24". */
const shortLabel = ({ semester: { season, year } }: TimePoint) =>
  `${SEASONS[season]} ${String(year).slice(-2)}`;

interface CompareTimeProps {
  groups: RankedGroup[];
  everyone: RankedGroup[];
  metric: TimeMetric;
  missing: Missing;
  /** What everyone is, like "Course average". */
  averageLabel: string;
}

/** One line for each professor or course, from semester to semester. */
export function CompareTime({ groups, everyone, metric, missing, averageLabel }: CompareTimeProps) {
  const { broughtOut, legend } = useBroughtOut(groups);
  const points = useMemo(
    () => overTime(groups, everyone, metric, missing),
    [groups, everyone, metric, missing]
  );
  const { label, format } = TIME_METRICS.find((m) => m.key === metric)!;
  if (points.length < 2) {
    return (
      <p className="mb-4 text-muted">There aren&apos;t enough semesters to show how it changed.</p>
    );
  }
  return (
    <div>
      <p className="mb-2 text-sm text-muted">{label} by semester</p>
      <figure aria-label={`${label} by semester`}>
        <ChartArea style={{ height: 300 }}>
          <LineChart data={points} margin={{ top: 8, right: 14, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="at"
              type="number"
              domain={["dataMin", "dataMax"]}
              ticks={points.map((p) => p.at)}
              tickFormatter={(at: number) => shortLabel(points.find((p) => p.at === at)!)}
              interval="preserveStartEnd"
              minTickGap={10}
              tickLine={false}
              tick={{ fill: "var(--fg)", fontSize: 13 }}
              axisLine={{ stroke: "var(--muted)" }}
              height={28}
            />
            <YAxis
              width={42}
              domain={["auto", "auto"]}
              tickCount={5}
              tickFormatter={(value: number) =>
                metric === "gpa" ? value.toFixed(1) : format(value)
              }
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
            />
            <Tooltip
              cursor={{ stroke: "var(--field)" }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 20 }}
              content={({ payload }) => {
                const point = payload[0]?.payload as TimePoint | undefined;
                if (!point) return null;
                return (
                  <ChartTooltip title={semesterLabel(point.semester)}>
                    {groups
                      .map(({ title }, i) => ({ title, i, value: point.values[i] ?? null }))
                      .filter(({ value }) => value !== null)
                      .sort((a, b) => b.value! - a.value!)
                      .map(({ title, i, value }) => (
                        <span key={i} className="flex items-center gap-2">
                          <Swatch i={i} />
                          {title}
                          <span className="ml-auto pl-3 tabular-nums">{format(value!)}</span>
                        </span>
                      ))}
                    {point.average !== null && (
                      <span className="flex justify-between gap-3 opacity-75">
                        {averageLabel}
                        <span className="tabular-nums">{format(point.average)}</span>
                      </span>
                    )}
                  </ChartTooltip>
                );
              }}
            />
            <Line
              dataKey="average"
              name={averageLabel}
              stroke="var(--muted)"
              strokeWidth={7}
              strokeOpacity={0.3}
              strokeLinecap="round"
              dot={false}
              activeDot={false}
              connectNulls
              {...DRAW}
            />
            {groups.map(({ key, title }, i) => (
              <Line
                key={key}
                name={title}
                dataKey={(point: TimePoint) => point.values[i]}
                {...lineStyle(i)}
                {...lineProps(key, broughtOut)}
                // Someone who taught it once would have no line.
                dot={{
                  r: 3,
                  strokeWidth: 0,
                  fill: lineStyle(i).stroke,
                  fillOpacity: lineProps(key, broughtOut).strokeOpacity,
                }}
                activeDot={{ r: 5 }}
                connectNulls
                {...DRAW}
              />
            ))}
          </LineChart>
        </ChartArea>
        <div className="sr-only">
          <table>
            <caption>{label} by semester</caption>
            <thead>
              <tr>
                <th>Semester</th>
                {groups.map((g) => (
                  <th key={g.key}>{g.title}</th>
                ))}
                <th>{averageLabel}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.at}>
                  <th>{semesterLabel(point.semester)}</th>
                  {[...point.values, point.average].map((value, i) => (
                    <td key={i}>{value === null ? "—" : format(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted">
        <i className="h-[7px] w-6 rounded-full bg-muted opacity-30" />
        {averageLabel}
      </p>
      <Legend {...legend} />
    </div>
  );
}
