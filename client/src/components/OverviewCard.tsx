import type { ChartType } from "@/lib/chartOptions";
import { formatGpa, type Stats } from "@/lib/stats";
import type { RMPInstructor } from "@utd-grades/db";
import { ChevronRight } from "lucide-react";
import { MiniGraph } from "./charts/MiniGraph";

interface OverviewCardProps {
  stats: Stats;
  /** Set when the page is about one professor. */
  rating: RMPInstructor | null;
  /** How the small graph looks. */
  graph: ChartType;
  onOpen: () => void;
}

/** A whole course or professor in one line, for phones. Opens the full chart, which would be below a long list. */
export function OverviewCard({ stats, rating, graph, onOpen }: OverviewCardProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-end gap-4 rounded-2xl bg-card outline outline-line -outline-offset-1 py-3.5 pr-2.5 pl-4 text-left transition-colors active:bg-raised"
    >
      <Figure value={formatGpa(stats.mean)} label="Mean GPA" />
      <Figure value={stats.median ?? "—"} label="Median" />
      {rating?.quality_rating && <Figure value={rating.quality_rating.toFixed(1)} label="RMP" />}
      <MiniGraph type={graph} stats={stats} className="h-11 min-w-0 flex-1 gap-0.5" />
      <span className="sr-only">Show all grades</span>
      <ChevronRight className="-ml-1.5 size-5 shrink-0 self-center text-muted" aria-hidden />
    </button>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <span className="shrink-0">
      <b className="block text-[26px] leading-none font-bold tabular-nums">{value}</b>{" "}
      <span className="mt-1.5 block text-[13px] leading-none text-muted">{label}</span>
    </span>
  );
}
