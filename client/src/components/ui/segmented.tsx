import { cn } from "@/lib/cn";
import { motion } from "motion/react";
import { ToggleGroup } from "radix-ui";
import { useId, useState } from "react";

interface SegmentedProps {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** For settings of a chart, on top of a card. */
  small?: boolean;
  /** Takes the whole width on phones, and is as tall as a finger needs. */
  fill?: boolean;
  "aria-label": string;
}

const PILL = "absolute inset-0";
// Set here instead of with a class, so that it isn't stretched while the pill changes width.
const ROUND = { borderRadius: 999 };
const SLIDE = { type: "spring", bounce: 0.15, duration: 0.4 } as const;

/** A row of options where exactly one is on. One pill slides to the active option, a fainter one follows the mouse. */
export function Segmented({ value, onValueChange, options, small = false, fill = false, ...props }: SegmentedProps) {
  const id = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      // Pressing the active option reports "", but one always has to be on.
      onValueChange={(next) => next && onValueChange(next)}
      onPointerLeave={() => setHovered(null)}
      className={cn("flex rounded-full p-[3px]", small ? "bg-raised text-sm" : "bg-card max-wide:w-full", fill && "w-fit max-wide:w-full")}
      {...props}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          // Touch screens would leave it behind after a tap.
          onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(option.value)}
          className={cn(
            "relative rounded-full whitespace-nowrap transition-colors duration-200 data-[state=on]:font-semibold data-[state=on]:text-bg",
            small ? "h-7.5 px-3" : "h-10 px-1 max-wide:flex-auto max-wide:text-[15px] wide:px-4",
            fill && "max-wide:h-10 max-wide:flex-1"
          )}
        >
          {hovered === option.value && (
            <motion.span
              layoutId={`${id}-hover`}
              transition={SLIDE}
              style={ROUND}
              className={cn(PILL, small ? "bg-line" : "bg-raised")}
            />
          )}
          {value === option.value && (
            <motion.span
              layoutId={`${id}-on`}
              transition={SLIDE}
              style={ROUND}
              className={cn(PILL, "bg-fg")}
            />
          )}
          <span className="relative">{option.label}</span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
