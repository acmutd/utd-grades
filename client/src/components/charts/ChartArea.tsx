import { useInView } from "motion/react";
import { useRef, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

/** For everything that draws data. Recharts leaves it out by itself for people who prefer less motion. */
export const DRAW = { animationDuration: 550, animationEasing: "ease-out" } as const;

interface ChartAreaProps {
  className?: string;
  height: number;
  children: ReactElement;
}

/** Holds a chart, and draws it once it's on screen so that its animation is seen. */
export function ChartArea({ className, height, children }: ChartAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  return (
    <div ref={ref} className={className} style={{ height }}>
      {/* Knowing the height, it doesn't have to measure it first, which would squash the chart when it changes. */}
      {inView && <ResponsiveContainer height={height}>{children}</ResponsiveContainer>}
    </div>
  );
}
