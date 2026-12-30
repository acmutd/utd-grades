import { cn } from "@/lib/cn";
import { isFew } from "@/lib/compare";
import { gradeBars } from "@/lib/grades";
import { ratingTags } from "@/lib/people";
import { bestOf, markBest, type Best, type RankedGroup } from "@/lib/rank";
import { formatGpa, formatPercent, pluralize } from "@/lib/stats";
import type { ReactNode, RefObject } from "react";
import { BestMark } from "./BestMark";

const VALUE = "inline-block text-xl font-bold tabular-nums";
/** For numbers that only a few students are behind, like in the list. */
const FEW = "font-normal text-muted";
const WHOLE_LETTERS = { whole: true, running: false, others: false };

/** The narrowest that a row of grades fits in. */
const COLUMN = 95;
/** About how wide a letter of a name is, at most. */
const LETTER = 10;
const GAP = 12;
/** Reaches the edges of the card, so that columns don't get cut off before them. */
const FULL_WIDTH = "-mx-4 px-4 wide:-mx-6.5 wide:px-6.5";

interface CompareTableProps {
  groups: RankedGroup[];
  average: Best;
  /** These are all from useSideScroll(). */
  headRef: RefObject<HTMLDivElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onHeadScroll: () => void;
  onRemove: (key: string) => void;
}

/** Any number of professors or courses next to each other. Scrolls sideways when they don't fit. */
export function CompareTable({
  groups,
  average,
  headRef,
  bodyRef,
  onScroll,
  onHeadScroll,
  onRemove,
}: CompareTableProps) {
  const best = bestOf(groups);
  const bars = new Map(groups.map((group) => [group.key, gradeBars(group.stats, WHOLE_LETTERS)]));
  const longest = Math.max(...[...bars.values()].flat().map((bar) => bar.share));
  const rated = groups.some((g) => g.rating?.quality_rating);
  const percent = (value: number | null) => (value === null ? "—" : formatPercent(value));
  // Names can be on several lines, but words shouldn't be cut off.
  const longestWord = Math.max(
    ...groups.flatMap((g) => g.title.split(/[\s-]+/)).map((word) => word.length)
  );
  const column = Math.max(COLUMN, longestWord * LETTER);
  const minWidth = groups.length * column + (groups.length - 1) * GAP;

  return (
    <div role="table" aria-label="Side by side">
      <div
        ref={headRef}
        onScroll={onHeadScroll}
        className={cn("sticky top-18 z-10 overflow-hidden bg-card pb-3 wide:top-19.5", FULL_WIDTH)}
      >
        <div role="row" className="grid gap-x-3" style={{ ...columns(groups.length), minWidth }}>
          {groups.map(({ key, title }) => (
            <div key={key} role="columnheader" className="min-w-0">
              <span className="line-clamp-3 leading-tight font-bold wrap-break-word">{title}</span>
              {/* With two, removing one would leave nothing to compare with. */}
              {groups.length > 2 && (
                <button
                  type="button"
                  aria-label={`Remove ${title}`}
                  onClick={() => onRemove(key)}
                  className="relative mt-0.5 rounded text-sm text-muted underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-1.5 hover:text-fg"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div
        ref={bodyRef}
        onScroll={onScroll}
        className={cn("overflow-x-auto overscroll-x-contain [scrollbar-width:thin]", FULL_WIDTH)}
      >
        <div style={{ minWidth }}>
          <Row label="Mean GPA" groups={groups}>
            {(g) => (
              <BestMark
                mark={isFew(g) ? null : markBest(g.stats.mean, best.mean, average.mean)}
                className={cn(VALUE, isFew(g) && FEW)}
              >
                {formatGpa(g.stats.mean)}
              </BestMark>
            )}
          </Row>
          <Row label="D, F or withdrew" groups={groups}>
            {(g) => (
              <BestMark
                mark={isFew(g) ? null : markBest(g.dfw, best.dfw, average.dfw, true)}
                className={cn(VALUE, isFew(g) && FEW)}
              >
                {percent(g.dfw)}
              </BestMark>
            )}
          </Row>
          <Row label="Grades" groups={groups}>
            {(g) => (
              <span className="mt-1 grid gap-1">
                {bars.get(g.key)!.map(({ key, fill, share }) => (
                  <span
                    key={key}
                    className="grid grid-cols-[11px_minmax(0,1fr)_34px] items-center gap-1.5 text-sm"
                  >
                    <span className="text-muted">{key}</span>
                    <i
                      aria-hidden
                      className="h-3.5 min-w-0.5 rounded-[3px]"
                      style={{ width: `${(share / longest) * 100}%`, background: fill }}
                    />
                    <span className="text-right tabular-nums">{formatPercent(share)}</span>
                  </span>
                ))}
              </span>
            )}
          </Row>
          <Row label="Based on" groups={groups}>
            {(g) => `${isFew(g) ? "Only " : ""}${pluralize(g.stats.graded, "grade")}`}
          </Row>
          {rated && (
            <>
              <Row label="Rate My Professors, out of 5" groups={groups}>
                {({ rating }) => (
                  <BestMark
                    mark={markBest(rating?.quality_rating || null, best.rating, average.rating)}
                    className={VALUE}
                  >
                    {rating?.quality_rating ? rating.quality_rating.toFixed(1) : "—"}
                  </BestMark>
                )}
              </Row>
              <Row label="Difficulty, out of 5" groups={groups}>
                {({ rating }) => (
                  <span className={VALUE}>{rating?.difficulty_rating?.toFixed(1) ?? "—"}</span>
                )}
              </Row>
              <Row label="Would take again" groups={groups}>
                {({ rating }) => (
                  // -1 means there aren't enough ratings to say
                  <span className={VALUE}>
                    {(rating?.would_take_again ?? -1) >= 0
                      ? `${Math.round(rating!.would_take_again!)}%`
                      : "—"}
                  </span>
                )}
              </Row>
              <Row label="Students say" groups={groups}>
                {({ rating }) => (
                  <span className="text-sm leading-snug">
                    {ratingTags(rating).join(", ") || "—"}
                  </span>
                )}
              </Row>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const columns = (count: number) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

interface RowProps {
  label: string;
  groups: RankedGroup[];
  children: (group: RankedGroup) => ReactNode;
}

/** The label is above the values, so that it doesn't take a column. It stays in view when scrolling sideways. */
function Row({ label, groups, children }: RowProps) {
  return (
    <div
      role="row"
      className="grid gap-x-3 gap-y-0.5 border-t border-line py-3"
      style={columns(groups.length)}
    >
      <span role="rowheader" className="sticky left-0 col-span-full w-fit text-sm text-muted">
        {label}
      </span>
      {groups.map((group) => (
        <div key={group.key} role="cell" className="min-w-0">
          {children(group)}
        </div>
      ))}
    </div>
  );
}
