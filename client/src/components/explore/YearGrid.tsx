import type { Group } from "@/lib/courses";
import { gpaColor, measure, METRICS, periods, type MetricKey, type Missing } from "@/lib/explore";
import { usePreference } from "@/lib/usePreference";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import type { Grades } from "@utd-grades/db";
import { useMemo } from "react";
import { Pager, usePager } from "../ui/pager";
import { Select } from "../ui/select";
import { View } from "./View";

const PER_PAGE = 10;
const CHOICES = ["gpa", "a", "dfw", "students"] as const satisfies MetricKey[];
const PHONE_YEARS = 5;

interface YearGridProps {
  groups: Group[];
  /** For the row they're compared with. */
  everyone: Grades[];
  noun: string;
  missing: Missing;
}

/** Who taught when, and how it went: one row per professor (or course), one column per school year. */
export function YearGrid({ groups, everyone, noun, missing }: YearGridProps) {
  const wide = useMediaQuery(WIDE_QUERY);
  const [metric, setMetric] = usePreference<(typeof CHOICES)[number]>("grid-metric", CHOICES, "gpa");

  const { years, rows, top } = useMemo(() => {
    const allYears = periods(everyone, "year");
    const row = (key: string, label: string, sections: Grades[]) => {
      const own = new Map(periods(sections, "year").map((p) => [p.index, p.sections]));
      return { key, label, values: allYears.map((year) => measure(metric, own.get(year.index) ?? [], missing)) };
    };
    const taught = groups
      .filter((g) => g.stats.graded > 0)
      .sort((a, b) => b.stats.students - a.stats.students)
      .map((g) => row(g.key, g.title, g.sections));
    return {
      years: allYears,
      rows: [row("", `All ${noun}s`, everyone), ...taught],
      // Without the total, which would drown out the rest.
      top: Math.max(0, ...taught.flatMap((r) => r.values.map((value) => value ?? 0))),
    };
  }, [groups, everyone, noun, metric, missing]);

  const from = wide ? 0 : Math.max(0, years.length - PHONE_YEARS);
  const [total, ...others] = rows;
  const { visible, pager } = usePager(
    others.filter((row) => row.values.slice(from).some((value) => value !== null)),
    PER_PAGE,
    (row) => row.key
  );
  const { format } = METRICS[metric];
  const cellStyle = (value: number) =>
    metric === "gpa"
      ? gpaColor(value)
      : {
          background: `color-mix(in srgb, var(--link) ${Math.round(Math.min(1, value / (top || 1)) * 36)}%, var(--raised))`,
        };

  return (
    <View
      heading="By year"
      controls={
        <Select
          small
          aria-label="Number shown"
          value={metric}
          onValueChange={(value) => setMetric(value as typeof metric)}
          options={CHOICES.map((key) => ({ value: key, label: METRICS[key].label }))}
        />
      }
    >
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-[13px] tabular-nums wide:text-sm">
        <thead>
          <tr className="text-muted">
            <td className="w-[32%] wide:w-55" />
            {years.slice(from).map((year) => (
              <th key={year.index} scope="col" className="pb-1.5 font-normal">
                {wide ? year.label : year.label.slice(2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[total!, ...visible].map(({ key, label, values }) => (
            <tr key={key}>
              <th scope="row" className="truncate pr-2 text-left font-semibold wide:text-base">
                {label}
              </th>
              {values.slice(from).map((value, i) => (
                <td
                  key={years[from + i]!.index}
                  className="h-9 rounded-md transition-colors duration-300"
                  style={value === null ? undefined : cellStyle(value)}
                >
                  {value !== null && format(value)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Pager {...pager} />
    </View>
  );
}
