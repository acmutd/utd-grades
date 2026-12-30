import { gradeBars } from "@/lib/grades";
import type { RankedGroup } from "@/lib/rank";
import { aggregate, formatPercent } from "@/lib/stats";
import { useMemo, type ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";
import { Legend, lineProps, lineStyle, Swatch, useBroughtOut } from "./series";

/** Gray, since it's only there to compare with. */
const AVERAGE = {
  stroke: "var(--field)",
  strokeWidth: 2.5,
  strokeDasharray: "3 6",
  strokeLinecap: "round",
} as const;
const LABEL = "Share who got each grade";
/** With more names than this, the tooltip would cover the chart. */
const MOST_NAMES = 8;

interface Point {
  key: string;
  shares: number[];
  average: number;
}

interface CompareLinesProps {
  groups: RankedGroup[];
  /** Who the average is of. */
  everyone: RankedGroup[];
  averageLabel: string;
  /** A, B, C instead of A+, A, A-. */
  whole: boolean;
  /** Goes next to what the chart is about. */
  action?: ReactNode;
}

/** One curve for each professor or course, and one for the average. Pressing or pointing at a name brings out its curve. */
export function CompareLines({ groups, everyone, averageLabel, whole, action }: CompareLinesProps) {
  const { broughtOut, legend } = useBroughtOut(groups);

  const points = useMemo((): Point[] => {
    const read = (stats: RankedGroup["stats"]) =>
      gradeBars(stats, { whole, running: false, others: false });
    const all = groups.map((g) => read(g.stats));
    return read(aggregate(everyone.flatMap((g) => g.sections))).map(({ key, share }, i) => ({
      key,
      shares: all.map((bars) => bars[i]!.share),
      average: share,
    }));
  }, [groups, everyone, whole]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{LABEL}</p>
        {action}
      </div>
      <figure aria-label={LABEL}>
        <ChartArea style={{ height: 300 }}>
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
                const all = groups
                  .map((g, i) => ({ key: g.key, title: g.title, share: point.shares[i]!, i }))
                  .filter(({ key }) => broughtOut === null || broughtOut === key)
                  .sort((a, b) => b.share - a.share);
                return (
                  <ChartTooltip title={point.key}>
                    {all.slice(0, MOST_NAMES).map(({ title, share, i }) => (
                      <span key={i} className="flex items-center gap-2">
                        <Swatch i={i} />
                        {title}
                        <span className="ml-auto pl-3 tabular-nums">{formatPercent(share)}</span>
                      </span>
                    ))}
                    <span className="flex items-center gap-2 opacity-75">
                      <AverageSwatch />
                      {averageLabel}
                      <span className="ml-auto pl-3 tabular-nums">
                        {formatPercent(point.average)}
                      </span>
                    </span>
                    {all.length > MOST_NAMES && (
                      <span className="opacity-75">and {all.length - MOST_NAMES} more</span>
                    )}
                  </ChartTooltip>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="average"
              name={averageLabel}
              {...AVERAGE}
              fill="none"
              dot={false}
              activeDot={false}
              {...DRAW}
            />
            {groups.map(({ key, title }, i) => (
              <Area
                key={key}
                type="monotone"
                name={title}
                dataKey={(point: Point) => point.shares[i]}
                {...lineStyle(i)}
                {...lineProps(key, broughtOut)}
                fill={lineStyle(i).stroke}
                // Filled ones on top of each other would turn into one gray shape.
                fillOpacity={
                  broughtOut === key ? 0.18 : broughtOut === null && groups.length <= 3 ? 0.1 : 0
                }
                activeDot={{ r: 4 }}
                {...DRAW}
              />
            ))}
          </AreaChart>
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
                <th>{averageLabel}</th>
              </tr>
            </thead>
            <tbody>
              {points.map(({ key, shares, average }) => (
                <tr key={key}>
                  <th>{key}</th>
                  {shares.map((share, i) => (
                    <td key={i}>{formatPercent(share)}</td>
                  ))}
                  <td>{formatPercent(average)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted">
        <AverageSwatch />
        {averageLabel}
      </p>
      <Legend {...legend} />
    </div>
  );
}

function AverageSwatch() {
  return (
    <svg aria-hidden width="22" height="6" className="shrink-0">
      <line x1="1.5" x2="20.5" y1="3" y2="3" {...AVERAGE} />
    </svg>
  );
}
