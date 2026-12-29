import { cn } from "@/lib/cn";
import { gradeBars } from "@/lib/grades";
import { ratingTags } from "@/lib/people";
import { bestOf, type RankedGroup } from "@/lib/rank";
import { formatCount, formatGpa, formatPercent } from "@/lib/stats";
import type { ReactNode } from "react";

const WHOLE_LETTERS = { whole: true, running: false, others: false };

/** Two or three professors or courses next to each other. For phones, where whole charts wouldn't fit side by side. */
export function CompareTable({ groups }: { groups: RankedGroup[] }) {
  const best = bestOf(groups);
  const bars = new Map(groups.map((group) => [group.key, gradeBars(group.stats, WHOLE_LETTERS)]));
  const longest = Math.max(...[...bars.values()].flat().map((bar) => bar.share));
  const rated = groups.some((g) => g.rating?.quality_rating);
  const percent = (value: number | null) => (value === null ? "—" : formatPercent(value));

  return (
    <div role="table" aria-label="Side by side">
      <div
        role="row"
        className="sticky top-18 z-10 -mx-4 grid gap-x-3 bg-card px-4 pb-3"
        style={columns(groups.length)}
      >
        {groups.map(({ key, title }) => (
          <span key={key} role="columnheader" className="line-clamp-2 leading-tight font-bold">
            {title}
          </span>
        ))}
      </div>
      <Row label="Mean GPA" groups={groups}>
        {(g) => <Value best={best.mean === g.stats.mean}>{formatGpa(g.stats.mean)}</Value>}
      </Row>
      <Row label="D, F or withdrew" groups={groups}>
        {(g) => <Value best={best.dfw === g.dfw}>{percent(g.dfw)}</Value>}
      </Row>
      <Row label="Grades" groups={groups}>
        {(g) => (
          <span className="mt-1 grid gap-1">
            {bars.get(g.key)!.map(({ key, fill, share }) => (
              <span key={key} className="grid grid-cols-[11px_minmax(0,1fr)_34px] items-center gap-1.5 text-sm">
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
        {(g) => `${formatCount(g.stats.graded)} grades`}
      </Row>
      {rated && (
        <>
          <Row label="Rate My Professors, out of 5" groups={groups}>
            {({ rating }) => (
              <Value best={best.rating === rating?.quality_rating}>{rating?.quality_rating?.toFixed(1) ?? "—"}</Value>
            )}
          </Row>
          <Row label="Difficulty, out of 5" groups={groups}>
            {({ rating }) => <Value>{rating?.difficulty_rating?.toFixed(1) ?? "—"}</Value>}
          </Row>
          <Row label="Would take again" groups={groups}>
            {({ rating }) => (
              // -1 means there aren't enough ratings to say
              <Value>{(rating?.would_take_again ?? -1) >= 0 ? `${Math.round(rating!.would_take_again!)}%` : "—"}</Value>
            )}
          </Row>
          <Row label="Students say" groups={groups}>
            {({ rating }) => <span className="text-sm leading-snug">{ratingTags(rating).join(", ") || "—"}</span>}
          </Row>
        </>
      )}
    </div>
  );
}

const columns = (count: number) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

interface RowProps {
  label: string;
  groups: RankedGroup[];
  children: (group: RankedGroup) => ReactNode;
}

/** The label is above the values, so that it doesn't take a column. */
function Row({ label, groups, children }: RowProps) {
  return (
    <div role="row" className="grid gap-x-3 gap-y-0.5 border-t border-line py-3" style={columns(groups.length)}>
      <span role="rowheader" className="col-span-full text-sm text-muted">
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

function Value({ best = false, children }: { best?: boolean; children: ReactNode }) {
  return (
    <span className={cn("inline-block text-xl font-bold tabular-nums", best && "rounded-md bg-[#6bd40f] px-1.5 text-[#111]")}>
      {children}
      {best && <span className="sr-only"> (best)</span>}
    </span>
  );
}
