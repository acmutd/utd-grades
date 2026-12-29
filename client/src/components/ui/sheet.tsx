import { useSwipeDown } from "@/lib/useSwipeDown";
import { Dialog } from "radix-ui";
import { memo, useLayoutEffect, useRef, type ReactNode } from "react";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Slides up from the bottom of the screen, and can be swiped away. Used for details on phones. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-[fade-in_250ms_ease-out] bg-black/50 data-[state=closed]:animate-[fade-out_200ms_ease-in_forwards]" />
        <SheetContent open={open} onClose={onClose} title={title}>
          {children}
        </SheetContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SheetContent({ open, onClose, title, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  useSwipeDown(panel, open, onClose);
  // Showing something else starts at its top.
  useLayoutEffect(() => {
    if (open) panel.current?.scrollTo(0, 0);
  }, [title, open]);
  return (
    <Dialog.Content
      ref={panel}
      aria-describedby={undefined}
      // Focusing the first button would show an outline around it.
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        panel.current?.focus();
      }}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[90dvh] animate-[sheet-in_350ms_var(--ease-smooth)] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-card pb-[max(1rem,env(safe-area-inset-bottom))] outline-none data-[state=closed]:animate-[sheet-out_200ms_ease-in_forwards]"
    >
      <Kept while={!open}>
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        <div aria-hidden className="sticky top-0 z-20 h-0">
          <i className="absolute top-2 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-field" />
        </div>
        {children}
      </Kept>
    </Dialog.Content>
  );
}

/** Keeps showing what it last had. By the time the sheet slides away, there's nothing selected to show anymore. */
const Kept = memo(
  function Kept({ children }: { while: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.while
);
