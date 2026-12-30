import { cn } from "@/lib/cn";
import { isFew } from "@/lib/compare";
import { gradeBars } from "@/lib/grades";
import { bestOf, markBest, type Best, type RankedGroup } from "@/lib/rank";
import { formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { BestMark } from "./BestMark";
import { Explain } from "./ui/tooltip";

/** From these shares on, there's room to write the percentage or the letter on it. */
const FITS_PERCENT = 0.1;
const FITS_LETTER = 0.07;

interface CompareBarsProps {
  groups: RankedGroup[];
  average: Best;
  /** A, B, C instead of A+, A, A-. */
  whole: boolean;
  onRemove: (key: string) => void;
}


/**
 * One bar for each professor or course, split into their grades. The highest GPA is first, but ones that only a few
 * students are behind go last.
 */
export function CompareBars({ groups, average, whole, onRemove }: CompareBarsProps) {
  const best = bestOf(groups);
  const rated = groups.some((g) => g.rating?.quality_rating);
  const removable = groups.length > 2;
  const columns = cn(
    "grid items-center gap-x-1.5",
    rated ? "grid-cols-[minmax(0,1fr)_repeat(3,46px)]" : "grid-cols-[minmax(0,1fr)_repeat(2,46px)]"
  );
  const sorted = groups.toSorted(
    (a, b) => Number(isFew(a)) - Number(isFew(b)) || (b.stats.mean ?? 0) - (a.stats.mean ?? 0)
  );

  return (
    <div>
      <div
        className={cn(
          "sticky top-18 z-10 flex gap-x-1.5 bg-card pb-2 text-sm text-muted wide:top-19.5",
          removable && "pr-9"
        )}
      >
        <div className={cn(columns, "flex-1 text-center")}>
          <span aria-hidden className="flex gap-2.5">
            {whole &&
              gradeBars(groups[0]!.stats, { whole, running: false, others: false }).map(
                ({ key, fill }) => (
                  <span key={key} className="flex items-center gap-1">
                    <i className="size-2.5 rounded-[3px]" style={{ background: fill }} />
                    {key}
                  </span>
                )
              )}
          </span>
          <Explain text="Average GPA of students who got a letter grade.">GPA</Explain>
          <Explain text="Got a D or F, or withdrew.">D/F/W</Explain>
          {rated && <Explain text="Quality out of 5 on Rate My Professors.">RMP</Explain>}
        </div>
      </div>
      <ul>
        {sorted.map((group) => {
          const { key, title, stats, dfw, rating } = group;
          const bars = gradeBars(stats, { whole, running: false, others: false });
          const few = isFew(group);
          const number = cn(
            "justify-self-center text-[17px] font-semibold",
            few && "font-normal text-muted"
          );
          const quality = rating?.quality_rating || null;
          return (
            <motion.li
              key={key}
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="border-t border-line py-3"
            >
              <div className="flex items-center gap-x-1.5">
                <div className={cn(columns, "flex-1")}>
                  <span className="min-w-0 leading-tight">
                    <span className="block font-semibold wrap-break-word">{title}</span>
                    <span className="text-sm text-muted">
                      {few && "Only "}
                      {pluralize(stats.graded, "grade")}
                    </span>
                  </span>
                  <BestMark mark={few ? null : markBest(stats.mean, best.mean, average.mean)} className={number}>
                    <span className="sr-only">GPA </span>
                    {formatGpa(stats.mean)}
                  </BestMark>
                  <BestMark mark={few ? null : markBest(dfw, best.dfw, average.dfw, true)} className={number}>
                    <span className="sr-only">D/F/W </span>
                    {dfw === null ? "—" : formatPercent(dfw)}
                  </BestMark>
                  {rated && (
                    <BestMark
                      mark={markBest(quality, best.rating, average.rating)}
                      className="justify-self-center text-[17px] font-semibold"
                    >
                      <span className="sr-only">RMP </span>
                      {quality?.toFixed(1) ?? "—"}
                    </BestMark>
                  )}
                </div>
                {removable && (
                  <button
                    type="button"
                    aria-label={`Remove ${title}`}
                    onClick={() => onRemove(key)}
                    className="relative grid size-7.5 shrink-0 place-items-center rounded-full text-muted after:absolute after:-inset-1.5 hover:bg-raised hover:text-fg"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
              <div
                role="img"
                aria-label={bars.map((bar) => `${bar.key}: ${formatPercent(bar.share)}`).join(", ")}
                className="mt-2 flex h-6 gap-0.5 overflow-hidden rounded-md"
              >
                {bars
                  .filter((bar) => bar.count > 0)
                  .map((bar) => (
                    <i
                      key={bar.key}
                      title={`${bar.key}: ${pluralize(bar.count, "student")}, ${formatPercent(
                        bar.share
                      )}`}
                      className={cn(
                        "grid min-w-0.5 place-items-center overflow-hidden text-xs font-semibold whitespace-nowrap not-italic transition-[flex-grow] duration-300",
                        bar.key === "F" ? "text-white" : "text-[#111]"
                      )}
                      style={{ flex: `${bar.share} 1 0`, background: bar.fill }}
                    >
                      {whole
                        ? bar.share >= FITS_PERCENT && formatPercent(bar.share)
                        : bar.share >= FITS_LETTER && bar.key}
                    </i>
                  ))}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
