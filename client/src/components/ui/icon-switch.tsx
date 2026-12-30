import { cn } from "@/lib/cn";
import { Switch } from "radix-ui";
import type { ReactNode } from "react";

interface IconSwitchProps {
  on: boolean;
  onChange: (on: boolean) => void;
  /** What it's like when it's off, and when it's on. */
  icons: [off: ReactNode, on: ReactNode];
  /** What being on means. */
  "aria-label": string;
  title: string;
}

/** A switch between two ways to show something. It's one control: pressing it anywhere moves the knob to the other icon. */
export function IconSwitch({ on, onChange, icons, ...props }: IconSwitchProps) {
  return (
    <Switch.Root
      checked={on}
      onCheckedChange={onChange}
      className="group relative flex h-11 w-20.5 shrink-0 items-center rounded-full bg-raised p-[3px] ring-line transition-shadow duration-200 ring-inset hover:ring-2"
      {...props}
    >
      {/* Stretches a bit while it's pressed. */}
      <Switch.Thumb className="absolute left-[3px] h-9.5 w-9.5 rounded-full bg-fg transition-[left,width] duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] group-active:w-11 data-[state=checked]:left-[41px] group-active:data-[state=checked]:left-[35px]" />
      {icons.map((icon, i) => (
        <span
          key={i}
          className={cn(
            "relative grid size-9.5 place-items-center transition-colors duration-200",
            on === (i === 1) && "text-bg"
          )}
        >
          {icon}
        </span>
      ))}
    </Switch.Root>
  );
}
