import { gradeBars, type BarOptions, type GradeBar } from "@/lib/explore";
import { formatCount, formatPercent, pluralize, type Stats } from "@/lib/stats";
import { usePreference, useSwitch } from "@/lib/usePreference";
import { memo, useMemo } from "react";
import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { OptionRow, Options, OptionSwitch } from "../ui/options";
import { Segmented } from "../ui/segmented";
import { ChartArea, DRAW } from "./ChartArea";
import { ChartTooltip } from "./ChartTooltip";

export interface GradeChartOptions extends BarOptions {
  unit: "share" | "count";
}

/** The chart's settings, and the button that holds them. One can drive several charts. */
export function useGradeChartOptions(hasOthers: boolean) {
  const [letters, setLetters] = usePreference("letters", ["all", "whole"], "all");
  const [unit, setUnit] = usePreference("unit", ["share", "count"], "share");
  const [running, setRunning] = useSwitch("running", false);
  const [others, setOthers] = useSwitch("others", false);
  const whole = letters === "whole";
  const options = useMemo(
    (): GradeChartOptions => ({ whole, unit, running, others }),
    [whole, unit, running, others]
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
      {hasOthers && !running && (
        <OptionSwitch label="Withdrew and pass/fail" on={others} onChange={setOthers} />
      )}
    </Options>
  );
  return { options, button };
}

/** The top of a scale that fits all of these. */
export function chartTop(options: GradeChartOptions, ...all: Stats[]): number {
  const values = all.flatMap((stats) => gradeBars(stats, options).map((bar) => bar[options.unit]));
  return Math.max(options.unit === "share" ? 0.2 : 1, ...values);
}

interface GradeChartProps {
  stats: Stats;
  options: GradeChartOptions;
  label: string;
  height: number;
  /** From chartTop(). Pass the same one to several charts to make them comparable. */
  top?: number;
}

/** Bars grow in, and move to their new height when showing something else. */
export const GradeChart = memo(function GradeChart({
  stats,
  options,
  label,
  height,
  top = chartTop(options, stats),
}: GradeChartProps) {
  const { unit, running } = options;
  const bars = useMemo(() => gradeBars(stats, options), [stats, options]);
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
              const bar = payload[0]?.payload as GradeBar | undefined;
              return bar ? (
                <ChartTooltip title={name(bar)}>
                  {pluralize(bar.count, "student")}, {(bar.share * 100).toFixed(1)}%
                </ChartTooltip>
              ) : null;
            }}
          />
          <Bar dataKey={unit} radius={[4, 4, 0, 0]} {...DRAW}>
            <LabelList
              dataKey={unit}
              position="top"
              fill="var(--muted)"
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
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key}>
                <th>{name(bar)}</th>
                <td>{bar.count}</td>
                <td>{formatPercent(bar.share)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
});
