import {
  canAddOthers,
  CHART_SETTINGS,
  chartOptions,
  type ChartType,
  type GradeChartOptions,
} from "@/lib/chartOptions";
import { cn } from "@/lib/cn";
import { barName, gradeBars, type GradeBar } from "@/lib/grades";
import { formatCount, formatPercent, pluralize, type Stats } from "@/lib/stats";
import { usePreference } from "@/lib/usePreference";
import { memo, useMemo, type ReactNode } from "react";
import { Bar, BarChart, DefaultZIndexes, Tooltip, XAxis, YAxis, ZIndexLayer } from "recharts";
import { OptionRow, Options, OptionSwitch } from "../ui/options";
import { FlipSwitch } from "../ui/flip-switch";
import { ChartArea } from "./ChartArea";
import { ChartHeading } from "./ChartHeading";
import { ChartTooltip } from "./ChartTooltip";
import { GradeLines } from "./GradeLines";
import { AverageSwatch } from "./series";

/** It's the same for every chart, except for the letters. */
const useChartSetting = <Name extends keyof typeof CHART_SETTINGS>(name: Name) =>
  usePreference<(typeof CHART_SETTINGS)[Name][number]>(name, CHART_SETTINGS[name], CHART_SETTINGS[name][0]);

interface OptionsFor {
  type: ChartType;
  /** Whether there are withdrawals, pass/fail and so on. */
  hasOthers: boolean;
  /** What the average is of, if there is one. */
  averageLabel?: string | undefined;
  comparing?: boolean;
}

/** The chart's settings, and the button that holds them. */
export function useGradeChartOptions({ type, hasOthers, averageLabel, comparing = false }: OptionsFor) {
  const [letters, setLetters] = useChartSetting(comparing ? "compareLetters" : "letters");
  const [unit, setUnit] = useChartSetting("unit");
  const [running, setRunning] = useChartSetting("running");
  const [others, setOthers] = useChartSetting("others");
  const [average, setAverage] = useChartSetting("average");
  const options = useMemo(
    () => chartOptions({ type, letters, compareLetters: letters, unit, running, others }, { comparing, hasOthers }),
    [type, letters, unit, running, others, comparing, hasOthers]
  );

  const button = (
    <Options aria-label="Chart options">
      <OptionRow label="Grades">
        <FlipSwitch
          aria-label="Whole letters"
          title={letters === "whole" ? "Show A+ A A−" : "Show A B C"}
          on={letters === "whole"}
          onChange={(on) => setLetters(on ? "whole" : "all")}
          options={["A+ A A−", "A B C"]}
        />
      </OptionRow>
      {!comparing && (
        <OptionRow label="Show">
          <FlipSwitch
            aria-label="Number of students"
            title={unit === "count" ? "Show %" : "Show students"}
            on={unit === "count"}
            onChange={(on) => setUnit(on ? "count" : "share")}
            options={["%", "Students"]}
          />
        </OptionRow>
      )}
      <OptionSwitch
        label="Add up: this grade or better"
        on={running === "on"}
        onChange={(on) => setRunning(on ? "on" : "off")}
      />
      {canAddOthers({ type, running }, hasOthers) && (
        <OptionSwitch
          label="Withdrew and pass/fail"
          on={others === "on"}
          onChange={(on) => setOthers(on ? "on" : "off")}
        />
      )}
      {/* It's never there with numbers of students. */}
      {averageLabel && options.unit === "share" && (
        <OptionSwitch
          label={averageLabel}
          on={average === "on"}
          onChange={(on) => setAverage(on ? "on" : "off")}
        />
      )}
    </Options>
  );
  return { options, button, showsAverage: average === "on" };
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
  const compares = average !== undefined && options.unit === "share";
  const series = useMemo(() => [{ key: title, title, stats, color: 0 }], [title, stats]);
  return (
    <>
      <ChartHeading
        type={type}
        options={options}
        line={type === "lines" && compares ? title : undefined}
        average={compares ? average?.label : undefined}
        action={action}
      />
      {type === "lines" ? (
        <GradeLines series={series} average={average ?? null} options={options} height={height} />
      ) : (
        <GradeBars {...props} />
      )}
    </>
  );
}

/** Bars grow in, and change to their new height when showing something else. */
const GradeBars = memo(function GradeBars({
  stats,
  average,
  options,
  label,
  height,
}: GradeBarsProps) {
  const { unit } = options;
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
  const name = ({ key }: GradeBar) => barName(key, options);
  return (
    <figure aria-label={label} className="relative">
      <ChartArea height={height}>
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
                      <AverageSwatch bar />
                      {usual.label}: {(bar.usual * 100).toFixed(1)}%
                    </span>
                  )}
                </ChartTooltip>
              ) : null;
            }}
          />
          <Bar
            dataKey={unit}
            // It's kept when the grades change, unlike the bar's own shape, so it can move.
            background={<Slot bars={bars} unit={unit} top={top} />}
            shape={drawNothing}
            isAnimationActive={false}
          />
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
    </figure>
  );
});

interface AverageBar extends GradeBar {
  usual: number | undefined;
}

/** How much of the space a bar takes up if there's another one behind it. */
const IN_FRONT = 0.66;
const LABEL_GAP = 6;
const ROUND = 4;
const drawNothing = () => null;

interface SlotProps {
  bars: AverageBar[];
  unit: GradeChartOptions["unit"];
  /** What the full height stands for. */
  top: number;
  /** Which one it is, and the space it has. The chart passes these. */
  index?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

/** Only the top is round: the rest of it is cut off. */
const upright = (height: number) => ({ y: -height, height: height + ROUND, rx: ROUND });
const CUT_OFF = { clipPath: `inset(0 0 ${ROUND}px)` };
const MOVES = "transition-[x,y,width,height] duration-500 ease-out";
const GROWS = "origin-bottom animate-[grow_500ms_var(--ease-smooth)] [transform-box:fill-box]";

/**
 * A grade's bar and its number, with what's usual as a gray bar behind it. The chart could move its bars by itself, but
 * from where they were on the page. When it also changes size, that's above or below the letters.
 */
function Slot({ bars, unit, top, index = -1, x = 0, y = 0, width = 0, height = 0 }: SlotProps) {
  const bar = bars[index];
  if (!bar) return null;
  const usually = (height * (bar.usual ?? 0)) / top;
  const own = (height * bar[unit]) / top;
  // Leaves some of the gray one visible on both sides.
  const inFront = width * (bar.usual === undefined ? 1 : IN_FRONT);
  const label = unit === "share" ? formatPercent(bar.share) : formatCount(bar.count);
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.bar}>
      {/* Everything stands on this, so it moves at once, like the letters. */}
      <g transform={`translate(${x + width / 2} ${y + height})`}>
        <rect
          x={-width / 2}
          width={width}
          {...upright(usually)}
          fill="var(--average)"
          className={cn(MOVES, GROWS)}
          style={CUT_OFF}
        />
        <rect
          x={-inFront / 2}
          width={inFront}
          {...upright(own)}
          fill={bar.fill}
          className={cn(MOVES, GROWS)}
          style={CUT_OFF}
        />
        {bar[unit] > 0 && (
          <text
            // On the colored one, also with the gray one behind it. Above that, it would look like the average's.
            style={{ transform: `translateY(${-own - LABEL_GAP}px)` }}
            textAnchor="middle"
            fill={bar.usual === undefined ? "var(--muted)" : "var(--fg)"}
            className="animate-[fade-in_300ms_250ms_backwards] text-[11px] transition-[transform,fill] duration-500 ease-out wide:text-[13px]"
          >
            {label}
          </text>
        )}
      </g>
    </ZIndexLayer>
  );
}
