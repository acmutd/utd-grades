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
        <Content>{text}</Content>
      </Primitive.Root>
    </Primitive.Provider>
  );
}

interface HintProps {
  /** Null for no explanation. */
  text: string | null;
  side?: "top" | "bottom";
  className: string;
  children: ReactNode;
}

/** Like Explain, but for something inside a button, which can't have another button in it. A keyboard can't reach it. */
export function Hint({ text, side = "top", className, children }: HintProps) {
  const [open, setOpen] = useState(false);
  if (text === null) return <span className={className}>{children}</span>;
  return (
    <Primitive.Provider delayDuration={150}>
      <Primitive.Root open={open} onOpenChange={setOpen}>
        <Primitive.Trigger
          asChild
          onPointerDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.preventDefault();
            // Touch screens can't hover. With a mouse, it's a click on the button around it.
            if ((event.nativeEvent as PointerEvent).pointerType !== "touch") return;
            event.stopPropagation();
            setOpen(true);
          }}
        >
          <span className={className}>{children}</span>
        </Primitive.Trigger>
        <Content side={side}>{text}</Content>
      </Primitive.Root>
    </Primitive.Provider>
  );
}

function Content({ side = "top", children }: { side?: "top" | "bottom"; children: ReactNode }) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        side={side}
        sideOffset={6}
        collisionPadding={12}
        className="z-50 origin-(--radix-tooltip-content-transform-origin) animate-pop-in data-[state=closed]:animate-pop-out max-w-60 rounded-lg bg-[#111] px-3 py-2 text-sm leading-snug text-white shadow-lg"
      >
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
