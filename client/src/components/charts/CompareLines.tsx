import { gradeBars } from "@/lib/grades";
import type { RankedGroup } from "@/lib/rank";
import { formatPercent } from "@/lib/stats";
import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import { Legend, lineProps, lineStyle, Swatch, useBroughtOut } from "./series";

interface Point {
  key: string;
  shares: number[];
}

interface CompareLinesProps {
  groups: RankedGroup[];
  /** Each point also counts every better grade. */
  running: boolean;
}

/** One line for each professor or course. Pressing or pointing at a name brings out its line. */
export function CompareLines({ groups, running }: CompareLinesProps) {
  const { broughtOut, legend } = useBroughtOut(groups);

  const points = useMemo((): Point[] => {
    const all = groups.map((g) => gradeBars(g.stats, { whole: false, running, others: false }));
    return all[0]!.map(({ key }, i) => ({ key, shares: all.map((bars) => bars[i]!.share) }));
  }, [groups, running]);
  const label = running ? "Share who got each grade or better" : "Share who got each grade";

  return (
    <div>
      <p className="mb-2 text-sm text-muted">{label}</p>
      <figure aria-label={label}>
        <ChartArea style={{ height: 300 }}>
          <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="key"
              interval={0}
              tickLine={false}
              tick={{ fill: "var(--fg)", fontSize: 13 }}
              axisLine={{ stroke: "var(--muted)" }}
              height={28}
            />
            <YAxis
              width={42}
              domain={running ? [0, 1] : [0, "auto"]}
              tickCount={5}
              tickFormatter={(value: number) => formatPercent(value)}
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
                const better = running && point.key !== "A+" && point.key !== "F";
                return (
                  <ChartTooltip title={better ? `${point.key} or better` : point.key}>
                    {groups
                      .map((g, i) => ({ title: g.title, share: point.shares[i]!, i }))
                      .sort((a, b) => b.share - a.share)
                      .map(({ title, share, i }) => (
                        <span key={i} className="flex items-center gap-2">
                          <Swatch i={i} />
                          {title}
                          <span className="ml-auto pl-3 tabular-nums">{formatPercent(share)}</span>
                        </span>
                      ))}
                  </ChartTooltip>
                );
              }}
            />
            {groups.map(({ key, title }, i) => (
              <Line
                key={key}
                name={title}
                dataKey={(point: Point) => point.shares[i]}
                {...lineStyle(i)}
                {...lineProps(key, broughtOut)}
                dot={false}
                activeDot={{ r: 4 }}
                {...DRAW}
              />
            ))}
          </LineChart>
        </ChartArea>
        <div className="sr-only">
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                <th>Grade</th>
                {groups.map((g) => (
                  <th key={g.key}>{g.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map(({ key, shares }) => (
                <tr key={key}>
                  <th>{key}</th>
                  {shares.map((share, i) => (
                    <td key={i}>{formatPercent(share)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <Legend {...legend} />
    </div>
  );
}
