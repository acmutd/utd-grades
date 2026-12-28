import { cn } from "@/lib/cn";
import { gradeShares, type Stats } from "@/lib/stats";

/** The shape of a grade distribution, with no labels. The numbers are always written out next to it. */
export function MiniBars({ stats, className }: { stats: Stats; className?: string }) {
  if (stats.graded === 0) return <span className={className} />;
  const tallest = Math.max(...stats.counts);
  return (
    <span aria-hidden className={cn("flex h-8.5 items-end gap-px", className)}>
      {gradeShares(stats).map(({ grade, count, fill }) => (
        <i
          key={grade}
          className="min-h-px flex-1 origin-bottom animate-[grow_500ms_var(--ease-smooth)]"
          style={{ height: `${(count / tallest) * 100}%`, background: fill }}
        />
      ))}
    </span>
  );
}
