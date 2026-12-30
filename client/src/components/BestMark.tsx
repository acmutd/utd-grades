import { cn } from "@/lib/cn";
import type { Mark } from "@/lib/rank";
import type { ReactNode } from "react";
import { Hint } from "./ui/tooltip";

interface BestMarkProps {
  mark: Mark | null;
  className?: string;
  children: ReactNode;
}

/** A number that's marked if it's the best of several. Green would look like it's good, so that's only if it is. */
export function BestMark({ mark, className, children }: BestMarkProps) {
  return (
    <Hint
      text={mark === "worse" ? "Best here, but worse than average." : null}
      className={cn(
        "rounded-md tabular-nums transition-colors duration-300",
        mark && "px-1.5",
        mark === "better" && "bg-[#6bd40f] text-[#111]",
        mark === "worse" && "ring-1 ring-muted ring-inset",
        className
      )}
    >
      {children}
      {mark && <span className="sr-only"> ({mark === "better" ? "best" : "best here, but worse than average"})</span>}
    </Hint>
  );
}
