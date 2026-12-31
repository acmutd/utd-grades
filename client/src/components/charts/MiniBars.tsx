import { cn } from "@/lib/cn";
import { gradeShares, type Stats } from "@/lib/stats";

export interface MiniBarsProps {
  stats: Stats;
  /** The share that takes up the full height, for ones next to each other. Its own biggest one, if left out. */
  tallest?: number | undefined;
  className?: string;
}

/** The shape of a grade distribution, with no labels. The numbers are always written out next to it. */
export function MiniBars({ stats, tallest, className }: MiniBarsProps) {
  if (stats.graded === 0) return <span className={className} />;
  const shares = gradeShares(stats);
  const full = tallest ?? Math.max(...shares.map(({ share }) => share));
  return (
    <span aria-hidden className={cn("flex h-8.5 items-end gap-px", className)}>
      {shares.map(({ grade, share, fill }) => (
        <i
          key={grade}
          className="min-h-px flex-1 origin-bottom animate-[grow_500ms_var(--ease-smooth)]"
          style={{ height: `${Math.min(1, share / full) * 100}%`, background: fill }}
        />
      ))}
    </span>
  );
}
