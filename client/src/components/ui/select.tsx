import { cn } from "@/lib/cn";
import { Check, ChevronDown } from "lucide-react";
import { Select as Primitive } from "radix-ui";
import { Fragment } from "react";

interface SelectProps {
  "value": string;
  "onValueChange": (value: string) => void;
  /** A divided one has a line above it. */
  "options": { value: string; label: string; divided?: boolean }[];
  "aria-label": string;
  /** For settings of a chart, on top of a card. */
  "small"?: boolean;
}

export function Select({ value, onValueChange, options, small = false, ...props }: SelectProps) {
  return (
    <Primitive.Root value={value} onValueChange={onValueChange}>
      <Primitive.Trigger
        className={cn(
          "group flex items-center gap-2 rounded-full border whitespace-nowrap hover:bg-raised",
          small
            ? "h-9 border-field px-3 text-sm"
            : // A bit smaller on phones, but as easy to tap.
              "relative h-11 border-line px-4 after:absolute after:inset-x-0 after:-inset-y-1 max-wide:h-10 max-wide:px-3.5 max-wide:text-[15px]"
        )}
        {...props}
      >
        <Primitive.Value />
        <Primitive.Icon>
          <ChevronDown
            className="size-4 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
            aria-hidden
          />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          position="popper"
          sideOffset={6}
          className="z-50 origin-(--radix-select-content-transform-origin) animate-pop-in data-[state=closed]:animate-pop-out max-h-[min(26rem,var(--radix-select-content-available-height))] min-w-(--radix-select-trigger-width) overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-xl"
        >
          <Primitive.Viewport>
            {options.map((option) => (
              <Fragment key={option.value}>
                {option.divided && <Primitive.Separator className="mx-3 my-1.5 h-px bg-line" />}
                <Primitive.Item
                  value={option.value}
                  className="flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 outline-none data-highlighted:bg-raised"
                >
                  <Primitive.ItemText>{option.label}</Primitive.ItemText>
                  <Primitive.ItemIndicator>
                    <Check className="size-4" aria-hidden />
                  </Primitive.ItemIndicator>
                </Primitive.Item>
              </Fragment>
            ))}
          </Primitive.Viewport>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
