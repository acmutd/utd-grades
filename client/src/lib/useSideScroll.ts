import { useCallback, useEffect, useRef, useState } from "react";

/**
 * For a table that scrolls sideways, with a header outside of it that stays at the top of the window. Moves the header
 * along, and tells what's out of view. When there are more columns than before, it goes to the new one. Does nothing
 * while the table isn't `shown`.
 */
export function useSideScroll(columns: number, shown: boolean) {
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  /** Where the header was last moved to. */
  const moved = useRef(0);
  const [more, setMore] = useState({ before: false, after: false });

  const update = useCallback(() => {
    if (!head.current || !body.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = body.current;
    head.current.scrollLeft = scrollLeft;
    moved.current = head.current.scrollLeft;
    const before = scrollLeft > 1;
    const after = scrollLeft < scrollWidth - clientWidth - 1;
    setMore((old) => (old.before === before && old.after === after ? old : { before, after }));
  }, []);

  useEffect(() => {
    if (!shown) return;
    const observer = new ResizeObserver(update);
    observer.observe(body.current!);
    return () => observer.disconnect();
  }, [shown, update]);

  const before = useRef(columns);
  useEffect(() => {
    if (shown && columns > before.current) scroll(body.current!, body.current!.scrollWidth);
    before.current = columns;
    update();
  }, [columns, shown, update]);

  return {
    head,
    body,
    more,
    onScroll: update,
    /** Shows the columns before or after the ones in view. */
    move: (direction: -1 | 1) =>
      scroll(body.current!, body.current!.scrollLeft + direction * body.current!.clientWidth * 0.8),
    /** The header only scrolls by itself when focus moves to something in it that's out of view. */
    onHeadScroll: () => {
      const left = head.current!.scrollLeft;
      if (Math.abs(left - moved.current) > 1) body.current!.scrollLeft = left;
    },
  };
}

function scroll(element: HTMLElement, left: number) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollTo({ left, behavior: still ? "auto" : "smooth" });
}
