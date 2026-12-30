import type { ChartType } from "@/lib/chartOptions";
import { cn } from "@/lib/cn";
import { isFew, hasColors } from "@/lib/compare";
import { newestHeading, type Newest } from "@/lib/courses";
import { bestOf, markBest, type Best, type RankedGroup } from "@/lib/rank";
import { aggregate, formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { Fragment, useMemo, type ReactNode } from "react";
import { BestMark } from "./BestMark";
import { AverageSwatch, Swatch } from "./charts/series";
import { RowHeading } from "./RowHeading";
import { Explain } from "./ui/tooltip";

const NUMBER = "justify-self-center text-[17px] font-semibold tabular-nums";

interface CompareTableProps {
  /** Best first. */
  groups: RankedGroup[];
  /** What "best" is. */
  order: string;
  average: Best;
  /** Who the average is of. */
  everyone: RankedGroup[];
  newest: Newest | null;
  averageLabel: string;
  /** The type of chart that has the average, for its mark to be the same. Null if it's hidden. */
  averageIn: ChartType | null;
  /** The one that was pressed, which stands out in the graph. */
  pressed: string | null;
  onPress: (key: string | null) => void;
  onHover: (key: string | null) => void;
  onRemove: (key: string) => void;
}

/**
 * Everyone who's compared, and the graph's legend. Pressing or pointing at a name brings it out.
 */
export function CompareTable({
  groups,
  order,
  average,
  everyone,
  newest,
  averageLabel,
  averageIn,
  pressed,
  onPress,
  onHover,
  onRemove,
}: CompareTableProps) {
  const total = useMemo(() => aggregate(everyone.flatMap((g) => g.sections)), [everyone]);
  const best = bestOf(groups);
  const rated = groups.some((g) => g.rating?.quality_rating);
  const removable = groups.length > 2;
  const columns = cn(
    "grid flex-1 items-center gap-x-1.5",
    rated ? "grid-cols-[minmax(0,1fr)_repeat(3,46px)]" : "grid-cols-[minmax(0,1fr)_repeat(2,46px)]"
  );
  return (
    <motion.div layout="position" className="mt-5">
      <p className="mb-2 text-sm text-muted">
        {order}
      </p>
      <div
        className={cn(
          "sticky top-18 z-10 flex bg-card pb-2 text-sm text-muted wide:top-19.5",
          removable && "pr-9"
        )}
      >
        <div className={cn(columns, "text-center")}>
          <span />
          <Explain text="Average GPA of students who got a letter grade.">GPA</Explain>
          <Explain text="Got a D or F, or withdrew.">D/F/W</Explain>
          {rated && <Explain text="Quality out of 5 on Rate My Professors.">RMP</Explain>}
        </div>
      </div>
      <Row
        columns={columns}
        className="rounded-xl bg-raised px-3 -mx-3 mb-1"
        title={
          <span className="flex items-center gap-2 font-semibold">
            {averageIn ? <AverageSwatch bar={averageIn === "bars"} /> : <span className="w-3 shrink-0" />}
            {averageLabel}
          </span>
        }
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
      />
      <ul>
        {groups.map((group, i) => {
          const { key, title, stats, dfw, rating } = group;
          const few = isFew(group);
          const number = cn(NUMBER, few && "font-normal text-muted");
          const quality = rating?.quality_rating || null;
          return (
            <Fragment key={key}>
            <RowHeading text={newestHeading(groups, group, groups[i - 1], newest)} />
            <motion.li
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={cn(i > 0 && "border-t border-line")}
              onPointerEnter={(event) => event.pointerType === "mouse" && onHover(key)}
              onPointerLeave={() => onHover(null)}
            >
              <Row
                columns={columns}
                title={
                  <button
                    type="button"
                    aria-pressed={pressed === key}
                    aria-label={`Bring out ${title} in the graph`}
                    onClick={() => onPress(pressed === key ? null : key)}
                    className={cn(
                      "flex items-center gap-2.5 text-left font-semibold hover:text-link",
                      pressed === key && "text-link"
                    )}
                  >
                    {hasColors(groups.length) ? (
                      <Swatch color={i} />
                    ) : (
                      <span className="-mr-1 w-4 shrink-0 text-center text-xs font-normal whitespace-nowrap text-muted tabular-nums">{i + 1}</span>
                    )}
                    {title}
                  </button>
                }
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
              />
            </motion.li>
            </Fragment>
          );
        })}
      </ul>
    </motion.div>
  );
}

interface RowProps {
  columns: string;
  className?: string;
  title: ReactNode;
  count: string;
  numbers: ReactNode[];
  end: ReactNode;
}

function Row({ columns, className, title, count, numbers, end }: RowProps) {
  return (
    <div className={cn("py-2.5", className)}>
      <div className="flex items-center gap-x-1.5">
        <div className={columns}>
          <span className="min-w-0 leading-tight wrap-break-word">
            {title}
            <span className="block pl-5.5 text-sm text-muted">{count}</span>
          </span>
          {numbers}
        </div>
        {end}
      </div>
    </div>
  );
}
