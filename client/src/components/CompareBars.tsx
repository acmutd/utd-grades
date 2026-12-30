import { cn } from "@/lib/cn";
import { isFew } from "@/lib/compare";
import { gradeBars, type GradeBar } from "@/lib/grades";
import { bestOf, markBest, type Best, type RankedGroup } from "@/lib/rank";
import { aggregate, formatGpa, formatPercent, pluralize, type Stats } from "@/lib/stats";
import { useSharedState } from "@/lib/usePreference";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, type ReactNode } from "react";
import { BestMark } from "./BestMark";
import { Explain, Hint } from "./ui/tooltip";

/** From these shares on, there's room to write the percentage or the letter on it. */
const FITS_PERCENT = 0.1;
const FITS_LETTER = 0.07;
/** Up to here, there's room for a percentage after it. */
const FITS_AFTER = 0.85;

const NUMBER = "justify-self-center text-[17px] font-semibold tabular-nums";

interface CompareBarsProps {
  groups: RankedGroup[];
  average: Best;
  /** Who the average is of. */
  everyone: RankedGroup[];
  averageLabel: string;
  /** A, B, C instead of A+, A, A-. */
  whole: boolean;
  onRemove: (key: string) => void;
}

/**
 * One bar for each professor or course, split into their grades. The highest GPA is first, or the most of a grade once
 * it's picked, but ones that only a few students are behind go last.
 */
export function CompareBars({
  groups,
  average,
  everyone,
  averageLabel,
  whole,
  onRemove,
}: CompareBarsProps) {
  const [wanted, setPicked] = useSharedState("grade");
  const read = (stats: Stats) => gradeBars(stats, { whole, running: false, others: false });
  const total = useMemo(() => aggregate(everyone.flatMap((g) => g.sections)), [everyone]);
  const letters = read(total);
  // The one that was picked can be gone after switching between A and A+, A, A-.
  const picked = letters.some((bar) => bar.key === wanted) ? wanted : null;
  const usual = letters.find((bar) => bar.key === picked)?.share ?? null;

  const best = bestOf(groups);
  const rated = groups.some((g) => g.rating?.quality_rating);
  const removable = groups.length > 2;
  const columns = cn(
    "grid flex-1 items-center gap-x-1.5",
    rated ? "grid-cols-[minmax(0,1fr)_repeat(3,46px)]" : "grid-cols-[minmax(0,1fr)_repeat(2,46px)]"
  );
  const rows = groups
    .map((group) => {
      const bars = read(group.stats);
      const share = bars.find((bar) => bar.key === picked)?.share;
      return { group, bars, few: isFew(group), order: share ?? group.stats.mean ?? 0 };
    })
    .sort((a, b) => Number(a.few) - Number(b.few) || b.order - a.order);

  return (
    <div>
      <div
        role="group"
        aria-label="Line up a grade"
        className="mb-3 flex flex-wrap items-center gap-1.5 text-sm"
      >
        <span aria-hidden className="mr-1 text-muted">
          Line up
        </span>
        {letters.map(({ key, fill }) => (
          <button
            key={key}
            type="button"
            aria-pressed={picked === key}
            onClick={() => setPicked(picked === key ? null : key)}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-full border px-3",
              picked === key ? "border-fg font-semibold" : "border-line hover:bg-raised"
            )}
          >
            <i className="size-2.5 rounded-[3px]" style={{ background: fill }} />
            {key}
          </button>
        ))}
      </div>
      <div
        className={cn(
          "sticky top-18 z-10 flex bg-card pb-2 text-sm text-muted wide:top-19.5",
          removable && "pr-9"
        )}
      >
        <div className={cn(columns, "text-center")}>
          <span className="text-left">
            {picked ? `Most ${picked}${picked.length > 1 ? "" : "'s"} first` : "Highest GPA first"}
          </span>
          <Explain text="Average GPA of students who got a letter grade.">GPA</Explain>
          <Explain text="Got a D or F, or withdrew.">D/F/W</Explain>
          {rated && <Explain text="Quality out of 5 on Rate My Professors.">RMP</Explain>}
        </div>
      </div>
      <Row
        columns={columns}
        className="rounded-xl bg-raised px-3 -mx-3 mb-1"
        title={averageLabel}
        count={pluralize(total.graded, "grade")}
        numbers={[
          <span key="gpa" className={NUMBER}>
            {formatGpa(average.mean)}
          </span>,
          <span key="dfw" className={NUMBER}>
            {average.dfw === null ? "—" : formatPercent(average.dfw)}
          </span>,
          rated && (
            <span key="rmp" className={NUMBER}>
              {average.rating?.toFixed(1) ?? "—"}
            </span>
          ),
        ]}
        end={removable && <span className="size-7.5 shrink-0" />}
        bars={letters}
        whole={whole}
        picked={picked}
        usual={null}
      />
      <ul>
        {rows.map(({ group: { key, title, stats, dfw, rating }, bars, few }, i) => {
          const number = cn(NUMBER, few && "font-normal text-muted");
          const quality = rating?.quality_rating || null;
          return (
            <motion.li
              key={key}
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={cn(i > 0 && "border-t border-line")}
            >
              <Row
                columns={columns}
                title={title}
                count={`${few ? "Only " : ""}${pluralize(stats.graded, "grade")}`}
                numbers={[
                  <BestMark
                    key="gpa"
                    mark={few ? null : markBest(stats.mean, best.mean, average.mean)}
                    className={number}
                  >
                    <span className="sr-only">GPA </span>
                    {formatGpa(stats.mean)}
                  </BestMark>,
                  <BestMark
                    key="dfw"
                    mark={few ? null : markBest(dfw, best.dfw, average.dfw, true)}
                    className={number}
                  >
                    <span className="sr-only">D/F/W </span>
                    {dfw === null ? "—" : formatPercent(dfw)}
                  </BestMark>,
                  rated && (
                    <BestMark
                      key="rmp"
                      mark={markBest(quality, best.rating, average.rating)}
                      className={NUMBER}
                    >
                      <span className="sr-only">RMP </span>
                      {quality?.toFixed(1) ?? "—"}
                    </BestMark>
                  ),
                ]}
                end={
                  removable && (
                    <button
                      type="button"
                      aria-label={`Remove ${title}`}
                      onClick={() => onRemove(key)}
                      className="relative grid size-7.5 shrink-0 place-items-center rounded-full text-muted after:absolute after:-inset-1.5 hover:bg-raised hover:text-fg"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  )
                }
                bars={bars}
                whole={whole}
                picked={picked}
                usual={usual}
              />
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

interface RowProps extends SplitBarProps {
  columns: string;
  className?: string;
  title: string;
  count: string;
  numbers: ReactNode[];
  end: ReactNode;
}

function Row({ columns, className, title, count, numbers, end, ...bar }: RowProps) {
  return (
    <div className={cn("py-2.5", className)}>
      <div className="flex items-center gap-x-1.5">
        <div className={columns}>
          <span className="min-w-0 leading-tight wrap-break-word">
            <span className="mr-2 font-semibold">{title}</span>
            <span className="text-sm whitespace-nowrap text-muted max-wide:block">{count}</span>
          </span>
          {numbers}
        </div>
        {end}
      </div>
      <SplitBar {...bar} />
    </div>
  );
}

interface SplitBarProps {
  bars: GradeBar[];
  whole: boolean;
  /** Goes first, so that it starts in the same place for everyone. */
  picked: string | null;
  /** The average share of the picked grade, to mark with a line. */
  usual: number | null;
}

function SplitBar({ bars, whole, picked, usual }: SplitBarProps) {
  const first = bars.find((bar) => bar.key === picked);
  const share = first?.share ?? 0;
  const end = Math.max(share, usual ?? 0);
  const parts = [...(first ? [first] : []), ...bars.filter((bar) => bar !== first)];
  return (
    <div className="relative mt-1.5">
      <div
        role="img"
        aria-label={bars.map((bar) => `${bar.key}: ${formatPercent(bar.share)}`).join(", ")}
        className="flex h-5.5 gap-0.5 overflow-hidden rounded-md"
      >
        {parts
          .filter((bar) => bar.count > 0)
          .map((bar) => {
            const faded = picked !== null && bar !== first;
            return (
              <span
                key={bar.key}
                className={cn("min-w-0.5 transition-opacity duration-200", faded && "opacity-25")}
                style={{ flex: `${bar.share} 1 0`, background: bar.fill }}
              >
                <Hint
                  text={`${bar.key}: ${formatPercent(bar.share)}, ${pluralize(
                    bar.count,
                    "student"
                  )}`}
                  className={cn(
                    "grid size-full place-items-center overflow-hidden text-xs font-semibold whitespace-nowrap",
                    bar.key === "F" ? "text-white" : "text-[#111]"
                  )}
                >
                  {picked === null &&
                    (whole
                      ? bar.share >= FITS_PERCENT && formatPercent(bar.share)
                      : bar.share >= FITS_LETTER && bar.key)}
                </Hint>
              </span>
            );
          })}
      </div>
      {usual !== null && (
        <i
          aria-hidden
          className="pointer-events-none absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-fg ring-2 ring-card"
          style={{ left: `${usual * 100}%` }}
        />
      )}
      {picked !== null && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 flex items-center px-2 text-xs font-semibold",
            end > FITS_AFTER && "text-[#111]"
          )}
          // After the line, or on the bar if there's no room left after it.
          style={{ left: end > FITS_AFTER ? 0 : `${end * 100}%` }}
        >
          {formatPercent(share)}
        </span>
      )}
    </div>
  );
}
