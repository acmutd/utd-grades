import type { Group } from "@/lib/courses";
import { formatGpa, pluralize } from "@/lib/stats";
import { CartesianGrid, LabelList, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { ChartArea, DRAW } from "../charts/ChartArea";
import { ChartTooltip } from "../charts/ChartTooltip";
import { View } from "./View";

/** With more dots than this, names would run into each other. */
const MAX_NAMED = 10;

interface Dot {
  key: string;
  title: string;
  /** Written next to the dot. */
  name: string;
  gpa: number;
  quality: number;
  students: number;
}

/** Everyone with both grades and reviews. It takes two to have something to compare. */
export const plotDots = (groups: Group[]) =>
  groups.flatMap(({ key, title, stats, rating }): Dot[] =>
    stats.mean !== null && rating?.quality_rating
      ? [
          {
            key,
            title,
            name: title.split(" ").at(-1)!,
            gpa: stats.mean,
            quality: rating.quality_rating,
            students: stats.students,
          },
        ]
      : []
  );

/** Professors by their reviews and the grades they give: the top right has both. */
export function Plot({ groups }: { groups: Group[] }) {
  const dots = plotDots(groups);

  const gpas = dots.map((d) => d.gpa);
  const low = Math.max(0, Math.floor(Math.min(...gpas) * 2 - 0.1) / 2);
  const high = Math.min(4, Math.ceil(Math.max(...gpas) * 2) / 2);
  const unrated = groups.filter((g) => g.stats.mean !== null).length - dots.length;
  const axis = { type: "number", tick: { fill: "var(--muted)", fontSize: 12 }, tickLine: false } as const;

  return (
    <View heading="Reviews and grades">
      <figure aria-label="Rate My Professors quality by mean GPA" className="relative">
        <p className="mb-2 text-sm text-muted">↑ RMP quality</p>
        <ChartArea className="h-80">
          <ScatterChart margin={{ top: 24, right: 24, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--line)" />
            <XAxis
              {...axis}
              dataKey="gpa"
              domain={[low, high]}
              // Every half point, or every tenth when they're all close together.
              tickCount={high - low <= 0.5 ? 6 : (high - low) * 2 + 1}
              tickFormatter={(value: number) => value.toFixed(1)}
              axisLine={{ stroke: "var(--muted)" }}
            />
            <YAxis {...axis} dataKey="quality" domain={[1, 5]} axisLine={false} width={28} />
            <ZAxis dataKey="students" range={[60, 700]} />
            <Tooltip
              isAnimationActive={false}
              cursor={false}
              content={({ payload }) => {
                const dot = payload[0]?.payload as Dot | undefined;
                return dot ? (
                  <ChartTooltip title={dot.title}>
                    RMP {dot.quality.toFixed(1)}, {formatGpa(dot.gpa)} mean GPA
                    <br />
                    {pluralize(dot.students, "student")}
                  </ChartTooltip>
                ) : null;
              }}
            />
            <Scatter data={dots} fill="var(--link)" fillOpacity={0.75} stroke="var(--card)" {...DRAW}>
              {dots.length <= MAX_NAMED && (
                <LabelList dataKey="name" position="top" fill="var(--fg)" fontSize={13} />
              )}
            </Scatter>
          </ScatterChart>
        </ChartArea>
        <p className="mt-1 flex justify-between gap-4 text-sm text-muted">
          <span>{unrated > 0 && `${unrated} without reviews`}</span>
          <span>Mean GPA →</span>
        </p>
        <div className="sr-only">
          <table>
            <thead>
              <tr>
                <th>Professor</th>
                <th>RMP quality</th>
                <th>Mean GPA</th>
              </tr>
            </thead>
            <tbody>
              {dots.map((dot) => (
                <tr key={dot.key}>
                  <th>{dot.title}</th>
                  <td>{dot.quality.toFixed(1)}</td>
                  <td>{formatGpa(dot.gpa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
    </View>
  );
}
