import { useEffect, useEffectEvent } from "react";

const TYPING = "input, textarea, select, [contenteditable], [role=listbox], [role=radiogroup], [role=application], [role=group], [data-options]";

/** Calls `onMove` with -1 or 1 when the left or right arrow is pressed outside of a control that uses them itself. */
export function useArrowKeys(onMove: (step: -1 | 1) => void) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    // Holding a key counts as a single press.
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest(TYPING)) return;
    event.preventDefault();
    onMove(event.key === "ArrowLeft" ? -1 : 1);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
