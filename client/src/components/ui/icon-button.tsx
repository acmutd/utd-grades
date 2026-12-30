import { cn } from "@/lib/cn";
import type { ComponentProps } from "react";

export function IconButton({ className, ...props }: ComponentProps<"button"> & { "aria-label": string }) {
  return (
    <button
      type="button"
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-line transition-colors hover:bg-raised disabled:pointer-events-none disabled:opacity-40",
        className
      )}
      {...props}
    />
  );
}
