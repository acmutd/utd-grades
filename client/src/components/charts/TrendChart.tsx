import { formatGpa, pluralize, semesterFromIndex, semesterLabel, type TrendPoint } from "@/lib/stats";
import { memo } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";

const label = (index: number) => semesterLabel(semesterFromIndex(index));

export const TrendChart = memo(function TrendChart({ points }: { points: TrendPoint[] }) {
  const means = points.map((p) => p.mean);
  const low = Math.max(0, Math.floor(Math.min(...means) * 2) / 2);
  const high = Math.min(4, Math.max(low + 0.5, Math.ceil(Math.max(...means) * 2) / 2));
  const first = points[0]!.semester;
  const last = points[points.length - 1]!.semester;

  return (
    <figure className="relative" aria-label={`Mean GPA by semester, ${label(first)} to ${label(last)}`}>
      <ChartArea className="h-37">
        <LineChart data={points} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="semester"
            type="number"
            domain={[first, last]}
            ticks={[first, last]}
            padding={{ left: 8, right: 0 }}
            tickLine={false}
            axisLine={false}
            tick={({ x, y, payload }) => (
              <text
                x={x}
                y={Number(y) + 10}
                fontSize={13}
                fill="var(--muted)"
                textAnchor={(payload as { value: number }).value === first ? "start" : "end"}
              >
                {label((payload as { value: number }).value)}
              </text>
            )}
          />
          <YAxis
            domain={[low, high]}
            ticks={[low, high]}
            tickFormatter={(value: number) => value.toFixed(1)}
            tick={{ fill: "var(--muted)", fontSize: 13 }}
            tickLine={false}
            axisLine={false}
            width={30}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--line)" }}
            content={({ payload }) => {
              const point = payload[0]?.payload as TrendPoint | undefined;
              return point ? (
                <ChartTooltip title={label(point.semester)}>
                  {formatGpa(point.mean)} mean GPA, {pluralize(point.students, "student")}
                </ChartTooltip>
              ) : null;
            }}
          />
          <Line
            dataKey="mean"
            stroke="var(--fg)"
            strokeWidth={2}
            dot={{ r: 4, fill: "var(--fg)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: "var(--fg)", stroke: "var(--card)", strokeWidth: 2 }}
            {...DRAW}
          />
        </LineChart>
      </ChartArea>
      <div className="sr-only">
        <table>
          <caption>Mean GPA by semester</caption>
          <tbody>
            {points.map((point) => (
              <tr key={point.semester}>
                <th>{label(point.semester)}</th>
                <td>{formatGpa(point.mean)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
});
