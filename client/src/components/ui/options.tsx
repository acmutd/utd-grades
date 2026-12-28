import { cn } from "@/lib/cn";
import { SlidersHorizontal } from "lucide-react";
import { Popover, Switch } from "radix-ui";
import { useId, type ReactNode } from "react";

interface OptionsProps {
  "aria-label": string;
  /** Marks the button, for settings that hide things from the page. */
  active?: boolean;
  /** Matches the small controls on top of a card. */
  small?: boolean;
  children: ReactNode;
}

/** One button that holds a section's less used settings. */
export function Options({ active = false, small = false, children, ...props }: OptionsProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        className={cn(
          "relative grid shrink-0 place-items-center rounded-full border hover:bg-raised data-[state=open]:bg-raised",
          small ? "size-9 border-field" : "size-11 border-line"
        )}
        aria-label={active ? `${props["aria-label"]} (on)` : props["aria-label"]}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {active && <i className="absolute top-0 right-0 size-2.5 rounded-full bg-link" />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          aria-label={props["aria-label"]}
          data-options
          className="z-50 w-76 origin-(--radix-popover-content-transform-origin) animate-pop-in data-[state=closed]:animate-pop-out max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-card px-4 py-2 shadow-xl"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A setting with its name in front. */
export function OptionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <span aria-hidden>{label}</span>
      {children}
    </div>
  );
}

interface OptionSwitchProps {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

export function OptionSwitch({ label, on, onChange }: OptionSwitchProps) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <label htmlFor={id} className="flex-1 cursor-pointer py-2">
        {label}
      </label>
      <Switch.Root
        id={id}
        checked={on}
        onCheckedChange={onChange}
        className="h-6.5 w-11 shrink-0 rounded-full border border-field bg-raised p-[3px] data-[state=checked]:border-fg data-[state=checked]:bg-fg"
      >
        <Switch.Thumb className="block size-4.5 rounded-full bg-field transition-transform data-[state=checked]:translate-x-4.5 data-[state=checked]:bg-bg" />
      </Switch.Root>
    </div>
  );
}
