import type { ChartType } from "@/lib/chartOptions";
import { cn } from "@/lib/cn";
import { curve, type Point } from "@/lib/curve";
import { gradeShares } from "@/lib/stats";
import { useId } from "react";
import { MiniBars, type MiniBarsProps } from "./MiniBars";

/** A small graph that looks like the big one: bars, or a line. */
export function MiniGraph({ type, ...props }: MiniBarsProps & { type: ChartType }) {
  return type === "lines" ? <MiniLine {...props} /> : <MiniBars {...props} />;
}

/** It's stretched to fit. */
const WIDTH = 100;
const HEIGHT = 36;

/** Colored by grade, since there's no room to name them. */
function MiniLine({ stats, tallest, className }: MiniBarsProps) {
  const id = useId();
  if (stats.graded === 0) return <span className={className} />;
  const shares = gradeShares(stats);
  const full = tallest ?? Math.max(...shares.map(({ share }) => share));
  // In the middle of where the bars would be.
  const left = WIDTH / shares.length / 2;
  const points = shares.map(
    ({ share }, i): Point => [left + (i * WIDTH) / shares.length, HEIGHT * (1 - Math.min(1, share / full))]
  );
  const line = curve(points);
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn("h-8.5 origin-bottom animate-[grow_500ms_var(--ease-smooth)] overflow-visible", className)}
    >
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={left} x2={WIDTH - left}>
        {shares.map(({ grade, fill }, i) => (
          <stop key={grade} offset={i / (shares.length - 1)} stopColor={fill} />
        ))}
      </linearGradient>
      <path d={`${line}V${HEIGHT}H${left}Z`} fill={`url(#${id})`} fillOpacity={0.2} />
      <path
        d={line}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
