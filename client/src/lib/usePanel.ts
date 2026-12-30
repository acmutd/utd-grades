import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** What's open on top of the page. */
    panel?: string;
    /** For links to a comparison, which phones would otherwise only show the list for. */
    opensCompare?: boolean;
  }
}

/**
 * Whether something is open on top of the page, on phones. Opening it adds a step to the browser's history, so that
 * the phone's back button closes it instead of leaving the page.
 */
export function usePanel(name: string): [open: boolean, setOpen: (open: boolean) => void] {
  const open = useLocation({ select: (location) => location.state.panel === name });
  const navigate = useNavigate();
  const router = useRouter();
  // Both take a moment. Doing it again in the meantime would add two steps, or go back twice.
  const changing = useRef(false);
  useEffect(() => {
    changing.current = false;
  }, [open]);

  function setOpen(next: boolean) {
    if (next === open || changing.current) return;
    changing.current = true;
    if (next) {
      void navigate({ to: ".", search: (current) => current, state: { panel: name }, resetScroll: false });
    } else {
      router.history.back();
    }
  }
  return [open, setOpen];
}
