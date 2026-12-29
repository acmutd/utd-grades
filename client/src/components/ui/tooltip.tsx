import { Tooltip as Primitive } from "radix-ui";
import { useState, type ReactNode } from "react";

/** Explains the word it wraps, on hover, keyboard focus or tap. */
export function Explain({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Primitive.Provider delayDuration={150}>
      <Primitive.Root open={open} onOpenChange={setOpen}>
        <Primitive.Trigger
          type="button"
          // Pressing normally closes a tooltip, which would leave touch screens without a way to open it.
          onPointerDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
          className="relative cursor-help rounded underline after:absolute after:-inset-x-1.5 after:-inset-y-3 wide:after:hidden decoration-dotted decoration-1 underline-offset-4"
        >
          {children}
        </Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            sideOffset={6}
            collisionPadding={12}
            className="z-50 origin-(--radix-tooltip-content-transform-origin) animate-pop-in data-[state=closed]:animate-pop-out max-w-60 rounded-lg bg-[#111] px-3 py-2 text-sm leading-snug text-white shadow-lg"
          >
            {text}
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
