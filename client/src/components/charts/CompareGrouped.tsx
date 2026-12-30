import { withdrawRate } from "@/lib/compare";
import { gradeBars, type Missing } from "@/lib/grades";
import type { RankedGroup } from "@/lib/rank";
import { formatPercent } from "@/lib/stats";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import { Legend, seriesColor, useBroughtOut } from "./series";

const WITHDREW = "W";
const LABEL = "Share who got each grade, or withdrew";

interface Cluster {
  key: string;
  /** One for each group, in order. Null for withdrawals that aren't on record. */
  shares: (number | null)[];
}

interface CompareGroupedProps {
  groups: RankedGroup[];
  /** A, B, C instead of A+, A, A-. */
  whole: boolean;
  missing: Missing;
}

/** For each grade, one bar for each professor or course. */
export function CompareGrouped({ groups, whole, missing }: CompareGroupedProps) {
  const { broughtOut, legend } = useBroughtOut(groups);
  const clusters = useMemo((): Cluster[] => {
    const all = groups.map((g) => gradeBars(g.stats, { whole, running: false, others: false }));
    return [
      ...all[0]!.map(({ key }, i) => ({ key, shares: all.map((bars) => bars[i]!.share) })),
      { key: WITHDREW, shares: groups.map((g) => withdrawRate(g.sections, missing)) },
    ];
  }, [groups, whole, missing]);

  return (
    <div>
      <p className="mb-2 text-sm text-muted">{LABEL}</p>
      <figure aria-label={LABEL}>
        <ChartArea style={{ height: 300 }}>
          <BarChart
            data={clusters}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
            barCategoryGap="14%"
            barGap={0}
          >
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
              width={40}
              tickCount={5}
              tickFormatter={(value: number) => formatPercent(value)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 13 }}
            />
            <Tooltip
              cursor={{ fill: "var(--line)" }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 20 }}
              content={({ payload }) => {
                const cluster = payload[0]?.payload as Cluster | undefined;
                return cluster ? (
                  <ChartTooltip title={cluster.key === WITHDREW ? "Withdrew" : cluster.key}>
                    {groups.map(({ key, title }, i) => (
                      <span key={key} className="flex items-center gap-2">
                        <i
                          className="size-2.5 rounded-[3px]"
                          style={{ background: seriesColor(i) }}
                        />
                        {title}
                        <span className="ml-auto pl-3 tabular-nums">
                          {cluster.shares[i] === null ? "—" : formatPercent(cluster.shares[i]!)}
                        </span>
                      </span>
                    ))}
                  </ChartTooltip>
                ) : null;
              }}
            />
            {groups.map(({ key, title }, i) => (
              <Bar
                key={key}
                name={title}
                dataKey={(cluster: Cluster) => cluster.shares[i]}
                fill={seriesColor(i)}
                fillOpacity={broughtOut === null || broughtOut === key ? 1 : 0.15}
                radius={[2, 2, 0, 0]}
                {...DRAW}
              />
            ))}
          </BarChart>
        </ChartArea>
        <div className="sr-only">
          <table>
            <caption>{LABEL}</caption>
            <thead>
              <tr>
                <th>Grade</th>
                {groups.map((g) => (
                  <th key={g.key}>{g.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {clusters.map(({ key, shares }) => (
                <tr key={key}>
                  <th>{key === WITHDREW ? "Withdrew" : key}</th>
                  {shares.map((share, i) => (
                    <td key={i}>{share === null ? "—" : formatPercent(share)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <Legend {...legend} blocks />
    </div>
  );
}
