import { gradeBars, type BarOptions, type GradeBar } from "@/lib/grades";
import { formatCount, formatPercent, pluralize, type Stats } from "@/lib/stats";
import { usePreference, useSwitch } from "@/lib/usePreference";
import { memo, useMemo, type ReactNode } from "react";
import { Bar, BarChart, LabelList, Rectangle, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";
import { OptionRow, Options, OptionSwitch } from "../ui/options";
import { Segmented } from "../ui/segmented";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartHeading } from "./ChartHeading";
import { ChartTooltip } from "./ChartTooltip";
import type { ChartType } from "./chartType";
import { chartLabel, GradeLines } from "./GradeLines";
import { AverageSwatch } from "./series";

export interface GradeChartOptions extends BarOptions {
  unit: "share" | "count";
}

/** The chart's settings, and the button that holds them. */
export function useGradeChartOptions(hasOthers: boolean, type: ChartType) {
  const [letters, setLetters] = usePreference("letters", ["all", "whole"], "all");
  const [unit, setUnit] = usePreference("unit", ["share", "count"], "share");
  const [running, setRunning] = useSwitch("running", false);
  const [others, setOthers] = useSwitch("others", false);
  const whole = letters === "whole";
  // They come after the grades, but aren't worse than an F, so a line can't go through them.
  const canAddOthers = hasOthers && !running && type === "bars";
  const options = useMemo(
    (): GradeChartOptions => ({ whole, unit, running, others: others && canAddOthers }),
    [whole, unit, running, others, canAddOthers]
  );

  const button = (
    <Options aria-label="Chart options">
      <OptionRow label="Grades">
        <Segmented
          small
          aria-label="Grades"
          value={letters}
          onValueChange={(value) => setLetters(value as typeof letters)}
          options={[
            { value: "all", label: "A+ A A−" },
            { value: "whole", label: "A B C" },
          ]}
        />
      </OptionRow>
      <OptionRow label="Show">
        <Segmented
          small
          aria-label="Show"
          value={unit}
          onValueChange={(value) => setUnit(value as typeof unit)}
          options={[
            { value: "share", label: "%" },
            { value: "count", label: "Students" },
          ]}
        />
      </OptionRow>
      <OptionSwitch label="Add up: this grade or better" on={running} onChange={setRunning} />
      {canAddOthers && (
        <OptionSwitch label="Withdrew and pass/fail" on={others} onChange={setOthers} />
      )}
    </Options>
  );
  return { options, button };
}

interface GradeBarsProps {
  stats: Stats;
  /** What to compare it with. */
  average?: { label: string; stats: Stats } | undefined;
  options: GradeChartOptions;
  label: string;
  height: number;
}

interface GradeChartProps extends GradeBarsProps {
  type: ChartType;
  /** Whose grades they are. */
  title: string;
  /** Goes above the chart. */
  action: ReactNode;
}

/** One professor's, course's or section's grades, the way they chose to see them. */
export function GradeChart({ type, title, action, ...props }: GradeChartProps) {
  const { stats, average, options, height } = props;
  const series = useMemo(() => [{ key: title, title, stats, color: 0 }], [title, stats]);
  return (
    <>
      {(action || type === "lines") && <ChartHeading label={chartLabel(options)} action={action} />}
      {type === "lines" ? (
      <GradeLines series={series} average={average ?? null} options={options} height={height} />
      ) : (
        <GradeBars {...props} />
      )}
    </>
  );
}

/** Bars grow in, and move to their new height when showing something else. */
const GradeBars = memo(function GradeBars({
  stats,
  average,
  options,
  label,
  height,
}: GradeBarsProps) {
  const { unit, running } = options;
  // Everyone together always has more students, which says nothing.
  const usual = unit === "share" ? average : undefined;
  const bars = useMemo((): AverageBar[] => {
    const averages = usual && gradeBars(usual.stats, options);
    return gradeBars(stats, options).map((bar) => ({
      ...bar,
      usual: averages && (averages.find(({ key }) => key === bar.key)?.share ?? 0),
    }));
  }, [stats, usual, options]);
  const top = Math.max(unit === "share" ? 0.2 : 1, ...bars.map((bar) => Math.max(bar[unit], bar.usual ?? 0)));
  const name = ({ key }: GradeBar) => (running && key !== "F" && key !== "A+" ? `${key} or better` : key);
  return (
    <figure aria-label={label} className="relative">
      <ChartArea style={{ height }}>
        <BarChart data={bars} margin={{ top: 20, right: 0, bottom: 0, left: 0 }} barCategoryGap={1}>
          <XAxis
            dataKey="key"
            interval={0}
            tickLine={false}
            tick={{ fill: "var(--fg)", fontSize: bars.length > 14 ? 12 : 14 }}
            axisLine={{ stroke: "var(--muted)" }}
            height={28}
          />
          <YAxis hide domain={[0, top]} />
          <Tooltip
            cursor={{ fill: "var(--line)" }}
            isAnimationActive={false}
            content={({ payload }) => {
              const bar = payload[0]?.payload as AverageBar | undefined;
              return bar ? (
                <ChartTooltip title={name(bar)}>
                  {pluralize(bar.count, "student")}, {(bar.share * 100).toFixed(1)}%
                  {usual && bar.usual !== undefined && (
                    <span className="flex items-center gap-2 opacity-75">
                      <AverageSwatch />
                      {usual.label}: {(bar.usual * 100).toFixed(1)}%
                    </span>
                  )}
                </ChartTooltip>
              ) : null;
            }}
          />
          <Bar
            dataKey={unit}
            radius={[4, 4, 0, 0]}
            shape={(props: BarShapeProps) => <BarWithAverage {...props} top={top} />}
            {...DRAW}
          >
            <LabelList
              dataKey={unit}
              position="top"
              fill="var(--muted)"
              // Stays readable where the average goes through it.
              stroke="var(--card)"
              strokeWidth={4}
              paintOrder="stroke"
              className="animate-[fade-in_250ms] text-[11px] wide:text-[13px]"
              formatter={(value) =>
                !value ? "" : unit === "share" ? formatPercent(Number(value)) : formatCount(Number(value))
              }
            />
          </Bar>
        </BarChart>
      </ChartArea>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th>Grade</th>
              <th>Students</th>
              <th>Share</th>
              {usual && <th>{usual.label}</th>}
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key}>
                <th>{name(bar)}</th>
                <td>{bar.count}</td>
                <td>{formatPercent(bar.share)}</td>
                {usual && <td>{formatPercent(bar.usual ?? 0)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {usual && (
        <figcaption className="mt-2 flex items-center gap-2 text-sm text-muted">
          <AverageSwatch />
          {usual.label}
        </figcaption>
      )}
    </figure>
  );
});

interface AverageBar extends GradeBar {
  usual: number | undefined;
}

/** A bar with a line for how high it usually is. */
function BarWithAverage({ top, ...bar }: BarShapeProps & { top: number }) {
  const { usual } = bar.payload as AverageBar;
  const { x, width, background: plot } = bar;
  const y = usual !== undefined && plot ? (plot.y ?? 0) + (plot.height ?? 0) * (1 - usual / top) : null;
  return (
    <>
      <Rectangle {...bar} />
      {y !== null && (
        <line
          x1={x}
          x2={x + width}
          y1={0}
          y2={0}
          className="animate-[fade-in_300ms_250ms_backwards] transition-transform duration-500 ease-out"
          style={{ transform: `translateY(${y}px)` }}
          stroke="var(--fg)"
          strokeWidth={2}
          strokeDasharray="2 3"
        />
      )}
    </>
  );
}
