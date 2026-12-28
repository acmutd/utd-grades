import { useInView } from "motion/react";
import { useRef, type CSSProperties, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

/** For everything that draws data. Recharts leaves it out by itself for people who prefer less motion. */
export const DRAW = { animationDuration: 550, animationEasing: "ease-out" } as const;

interface ChartAreaProps {
  className?: string;
  style?: CSSProperties;
  children: ReactElement;
}

/** Holds a chart, and draws it once it's on screen so that its animation is seen. */
export function ChartArea({ className, style, children }: ChartAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  return (
    <div ref={ref} className={className} style={style}>
      {inView && <ResponsiveContainer>{children}</ResponsiveContainer>}
    </div>
  );
}
