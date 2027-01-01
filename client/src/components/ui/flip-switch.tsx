import { cn } from "@/lib/cn";
import { Switch } from "radix-ui";
import type { ReactNode } from "react";

interface FlipSwitchProps {
  on: boolean;
  onChange: (on: boolean) => void;
  /** What it's like when it's off, and when it's on: words or icons. */
  options: [off: ReactNode, on: ReactNode];
  /** What being on means. */
  "aria-label": string;
  /** What pressing it does. */
  title: string;
}

/** A switch between two ways to show something. It's one control: pressing it anywhere moves the knob to the other side. */
export function FlipSwitch({ on, onChange, options, ...props }: FlipSwitchProps) {
  const words = typeof options[0] === "string";
  return (
    <Switch.Root
      checked={on}
      onCheckedChange={onChange}
      className={cn(
        "group relative grid shrink-0 grid-cols-2 items-center rounded-full bg-raised p-[3px] ring-line transition-shadow duration-200 ring-inset hover:ring-2",
        words ? "h-9 text-sm" : "h-11 w-20.5"
      )}
      {...props}
    >
      {/* Half of the inside. Stretches a bit while it's pressed. */}
      <Switch.Thumb className="absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-brand transition-[left,width] duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] group-active:w-[calc(50%+3px)] data-[state=checked]:left-1/2 group-active:data-[state=checked]:left-[calc(50%-6px)]" />
      {options.map((option, i) => {
        const active = on === (i === 1);
        return (
          <span
            key={i}
            // The bold text is there twice, so that nothing moves when it changes.
            data-text={words ? option : undefined}
            className={cn(
              "relative grid place-items-center whitespace-nowrap transition-colors duration-200",
              words &&
                "px-3 after:invisible after:h-0 after:font-semibold after:content-[attr(data-text)]",
              active && "text-white",
              active && words && "font-semibold"
            )}
          >
            {option}
          </span>
        );
      })}
    </Switch.Root>
  );
}
