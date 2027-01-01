import { cn } from "@/lib/cn";
import { Check, Minus } from "lucide-react";
import { Checkbox as Primitive } from "radix-ui";
import type { ComponentProps } from "react";

/** A 20px box inside a finger-sized hit area. */
export function Checkbox({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root className={cn("group grid size-11 place-items-center rounded-lg", className)} {...props}>
      <span className="grid size-5 place-items-center rounded-md border-[1.5px] border-field text-white bg-origin-border group-data-[state=checked]:border-transparent group-data-[state=checked]:bg-brand group-data-[state=indeterminate]:border-transparent group-data-[state=indeterminate]:bg-brand">
        <Primitive.Indicator>
          <Check className="size-3.5 group-data-[state=indeterminate]:hidden" strokeWidth={3.5} aria-hidden />
          <Minus className="hidden size-3.5 group-data-[state=indeterminate]:block" strokeWidth={3.5} aria-hidden />
        </Primitive.Indicator>
      </span>
    </Primitive.Root>
  );
}
