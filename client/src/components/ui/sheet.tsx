import { Dialog } from "radix-ui";
import { memo, type ReactNode } from "react";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Slides up from the bottom of the screen. Used for details on phones. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-[fade-in_250ms_ease-out] bg-black/50 data-[state=closed]:animate-[fade-out_200ms_ease-in_forwards]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-40 max-h-[86dvh] animate-[sheet-in_350ms_var(--ease-smooth)] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-card outline-none data-[state=closed]:animate-[sheet-out_200ms_ease-in_forwards]"
        >
          <Kept while={!open}>
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            {children}
          </Kept>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Keeps showing what it last had. By the time the sheet slides away, there's nothing selected to show anymore. */
const Kept = memo(
  function Kept({ children }: { while: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.while
);
