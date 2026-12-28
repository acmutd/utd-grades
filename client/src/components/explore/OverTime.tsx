import {
  LETTERS,
  letterShares,
  measure,
  METRICS,
  periods,
  shareTicks,
  type MetricKey,
  type Missing,
  type Period,
  type PeriodKind,
} from "@/lib/explore";
import { aggregate, formatCount, formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { usePreference, useSwitch } from "@/lib/usePreference";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import type { Grades } from "@utd-grades/db";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartArea, DRAW } from "../charts/ChartArea";
import { ChartTooltip } from "../charts/ChartTooltip";
import { OptionRow, Options, OptionSwitch } from "../ui/options";
import { Pager, usePager } from "../ui/pager";
import { Segmented } from "../ui/segmented";
import { Select } from "../ui/select";
import { View } from "./View";
import { Legend } from "./Legend";

const METRIC_KEYS = Object.keys(METRICS) as MetricKey[];
/** With more bars than this, there's no room to write a number on each. */
const MAX_LABELED = 10;

export function OverTime({ sections, missing }: { sections: Grades[]; missing: Missing }) {
  const [metric, setMetric] = usePreference<MetricKey | "mix">("time-metric", ["mix", ...METRIC_KEYS], "mix");
  const [kind, setKind] = usePreference<PeriodKind>("time-by", ["year", "semester"], "year");
  const [summers, setSummers] = useSwitch("time-summers", true);
  const [table, setTable] = useSwitch("time-table", false);
  const hasSummers = sections.some((s) => s.semester.season === "Summer");
  const included = useMemo(
    () => (summers ? sections : sections.filter((s) => s.semester.season !== "Summer")),
    [sections, summers]
  );
  const list = useMemo(
    () => periods(included, kind).filter((p) => aggregate(p.sections).graded > 0),
    [included, kind]
  );

  return (
    <View
      heading="Over time"
      controls={
        <>
          <Select
            small
            aria-label="Show"
            value={metric}
            onValueChange={(value) => setMetric(value as typeof metric)}
            options={[
              { value: "mix", label: "All grades" },
              ...METRIC_KEYS.map((key) => ({ value: key, label: METRICS[key].label })),
            ]}
          />
          <Options small aria-label="Chart options">
            <OptionRow label="Group by">
              <Segmented
                small
                aria-label="Group by"
                value={kind}
                onValueChange={(value) => setKind(value as PeriodKind)}
                options={[
                  { value: "year", label: "Year" },
                  { value: "semester", label: "Semester" },
                ]}
              />
            </OptionRow>
            {hasSummers && <OptionSwitch label="Include summers" on={summers} onChange={setSummers} />}
            <OptionSwitch label="Show as a table" on={table} onChange={setTable} />
          </Options>
        </>
      }
    >
      {list.length === 0 ? (
        <p className="text-muted">No letter grades were given.</p>
      ) : table ? (
        <PagedTable list={list} missing={missing} />
      ) : (
        <figure
          aria-label={`${metric === "mix" ? "Grades" : METRICS[metric].label} over time`}
          className="relative"
        >
          {metric === "mix" ? (
            <MixChart list={list} kind={kind} />
          ) : (
            <MetricChart metric={metric} list={list} all={included} missing={missing} kind={kind} />
          )}
          <div className="sr-only">
            <PeriodTable list={list} missing={missing} />
          </div>
        </figure>
      )}
    </View>
  );
}

/** Labels for the time axis: years in full, or each semester's season with the year where it changes. */
function timeAxis(list: Period[], kind: PeriodKind, compact: boolean) {
  const yearOf = (i: number) => list[i]?.label.split(" ")[1];
  const narrow = compact && list.length > 6;
  return {
    dataKey: "label",
    interval: 0,
    tickLine: false,
    axisLine: { stroke: "var(--muted)" },
    height: 40,
    tick: ({ x, y, index }: { x: number | string; y: number | string; index: number }) => {
      const { label } = list[index]!;
      const lines =
        kind === "year"
          ? [!narrow ? label : (list.length - 1 - index) % 2 === 0 ? label.slice(2) : ""]
          : [
              compact ? "" : label.startsWith("Fall") ? "Fall" : label.slice(0, 3),
              // Two years next to each other wouldn't fit on a phone.
              yearOf(index) !== yearOf(index - 1) && !(compact && index === 0 && yearOf(1) !== yearOf(0))
                ? compact
                  ? `’${yearOf(index)!.slice(2)}`
                  : yearOf(index)
                : "",
            ];
      return (
        <text x={x} y={Number(y) + 6} fontSize={compact ? 11 : 12} fill="var(--muted)" textAnchor="middle">
          {lines.map((line, i) => (
            <tspan key={i} x={x} dy={i === 0 ? 4 : compact ? 0 : 15} className={i ? "fill-fg" : undefined}>
              {line}
            </tspan>
          ))}
        </text>
      );
    },
  };
}

function MixChart({ list, kind }: { list: Period[]; kind: PeriodKind }) {
  const compact = !useMediaQuery(WIDE_QUERY);
  const rows = useMemo(
    () => list.map(({ label, sections }) => ({ label, ...letterShares(sections) })),
    [list]
  );

  return (
    <>
      <Legend />
      <ChartArea className="h-80">
        <BarChart
          data={rows}
          margin={{ top: 4, right: compact ? 8 : 0, bottom: 0, left: 0 }}
          barCategoryGap="12%"
        >
          <XAxis {...timeAxis(list, kind, compact)} />
          <YAxis
            domain={[0, 1]}
            ticks={shareTicks(1)}
            tickFormatter={formatPercent}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={42}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ fill: "var(--line)" }}
            content={({ payload }) => {
              const row = payload[0]?.payload as typeof rows[number] | undefined;
              return row ? (
                <ChartTooltip title={row.label}>
                  {LETTERS.map(({ key }) => (
                    <span key={key} className="flex justify-between gap-5 tabular-nums">
                      {key} <span>{formatPercent(row[key])}</span>
                    </span>
                  ))}
                </ChartTooltip>
              ) : null;
            }}
          />
          {LETTERS.map(({ key, fill }) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="grades"
              fill={fill}
              stroke="var(--card)"
              strokeWidth={2}
              {...DRAW}
            >
              {list.length <= MAX_LABELED && (
                <LabelList
                  dataKey={key}
                  position="center"
                  fill={key === "F" ? "#fff" : "#111"}
                  fontSize={compact ? 10 : 13}
                  formatter={(share) => (Number(share) >= 0.055 ? formatPercent(Number(share)) : "")}
                />
              )}
            </Bar>
          ))}
        </BarChart>
      </ChartArea>
    </>
  );
}

interface MetricChartProps {
  metric: MetricKey;
  list: Period[];
  /** What the average line covers. */
  all: Grades[];
  missing: Missing;
  kind: PeriodKind;
}

function MetricChart({ metric, list, all, missing, kind }: MetricChartProps) {
  const compact = !useMediaQuery(WIDE_QUERY);
  const { format, label, max } = METRICS[metric];
  const rows = list.map((p) => ({
    label: p.label,
    value: measure(metric, p.sections, missing),
    students: aggregate(p.sections).students,
  }));
  const values = rows.map((r) => r.value).filter((v) => v !== null);
  // GPAs differ too little to show from zero.
  const ticks = max === 1 ? shareTicks(Math.min(1, Math.max(0.05, ...values) * 1.08)) : undefined;
  const domain: [number, number | "auto"] =
    metric === "gpa"
      ? [Math.floor(Math.min(...values) * 2) / 2, Math.min(4, Math.ceil(Math.max(...values) * 2) / 2)]
      : [0, ticks?.at(-1) ?? "auto"];
  if (domain[0] === domain[1]) domain[0] -= 0.5;
  const average = metric === "students" ? null : measure(metric, all, missing);
  const isRate = max !== undefined;
  const edge = isRate ? 18 : 0;
  const labels = list.length <= MAX_LABELED && (
    <LabelList
      dataKey="value"
      position="top"
      offset={isRate ? 9 : 5}
      fill="var(--fg)"
      fontSize={compact ? 11 : 13}
      formatter={(value) => (value === null || value === undefined ? "" : format(Number(value)))}
    />
  );

  return (
    <ChartArea className="h-72">
      <ComposedChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} barCategoryGap="16%">
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis {...timeAxis(list, kind, compact)} padding={{ left: edge, right: edge }} />
        <YAxis
          domain={domain}
          {...(ticks && { ticks })}
          tickCount={metric === "gpa" ? ((domain[1] as number) - domain[0]) * 2 + 1 : 5}
          tickFormatter={(value: number) => (metric === "gpa" ? value.toFixed(1) : format(value))}
          tick={{ fill: "var(--muted)", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={42}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={isRate ? { stroke: "var(--field)" } : { fill: "var(--line)" }}
          content={({ active, label: at }) => {
            const row = rows.find((r) => r.label === at);
            return active && row ? (
              <ChartTooltip title={row.label}>
                {label}: {row.value === null ? "no data" : format(row.value)}
                <br />
                {pluralize(row.students, "student")}
              </ChartTooltip>
            ) : null;
          }}
        />
        {average !== null && (
          <ReferenceLine
            y={average}
            stroke="var(--field)"
            strokeDasharray="4 4"
            label={{
              value: `Overall ${format(average)}`,
              position: "insideBottomRight",
              fill: "var(--muted)",
              fontSize: 12,
            }}
          />
        )}
        {isRate ? (
          <Line
            dataKey="value"
            stroke="var(--fg)"
            strokeWidth={2}
            dot={{ r: 4, fill: "var(--fg)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "var(--fg)", stroke: "var(--card)", strokeWidth: 2 }}
            {...DRAW}
          >
            {labels}
          </Line>
        ) : (
          <Bar dataKey="value" fill="var(--link)" radius={[4, 4, 0, 0]} {...DRAW}>
            {labels}
          </Bar>
        )}
      </ComposedChart>
    </ChartArea>
  );
}

/** Every number behind the charts, newest first. */
function PagedTable({ list, missing }: { list: Period[]; missing: Missing }) {
  const newest = useMemo(() => list.toReversed(), [list]);
  const { visible, pager } = usePager(newest, 9, (period) => period.index);
  return (
    <>
      <div
        role="region"
        aria-label="Grades over time"
        tabIndex={0}
        className="overflow-x-auto text-right tabular-nums [&_table]:w-full [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_td]:px-2 [&_td]:py-2.5 [&_th]:px-2 [&_th]:py-2.5 [&_th]:whitespace-nowrap [&_th:first-child]:text-left [&_thead]:text-sm [&_thead]:text-muted"
      >
        <PeriodTable list={visible} missing={missing} />
      </div>
      <Pager {...pager} />
    </>
  );
}

function PeriodTable({ list, missing }: { list: Period[]; missing: Missing }) {
  return (
    <table>
      <thead>
        <tr>
          <th>When</th>
          {["Students", "Mean", "Median", "A", "B", "C", "D", "F", "Withdrew"].map((name) => (
            <th key={name}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.map(({ index, label, sections }) => {
          const stats = aggregate(sections);
          const shares = letterShares(sections);
          const withdrew = measure("w", sections, missing);
          return (
            <tr key={index}>
              <th>{label}</th>
              <td>{formatCount(stats.students)}</td>
              <td>{formatGpa(stats.mean)}</td>
              <td>{stats.median}</td>
              {LETTERS.map(({ key }) => (
                <td key={key}>{formatPercent(shares[key])}</td>
              ))}
              <td>{withdrew === null ? "—" : formatPercent(withdrew)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
