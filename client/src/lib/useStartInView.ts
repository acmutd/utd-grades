import { useEffect, useRef } from "react";

const MARGIN = 24;

/**
 * For something that scrolls by itself and sticks to the window. When `content` changes to something else, it goes back
 * to its start, and the page scrolls if that's above the window. That happens near the end of a long list.
 */
export function useStartInView<T extends HTMLElement>(content: string | null) {
  const ref = useRef<T>(null);
  const shown = useRef(content);

  useEffect(() => {
    if (shown.current === content) return;
    shown.current = content;
    if (!ref.current) return;
    ref.current.scrollTop = 0;
    const { top } = ref.current.getBoundingClientRect();
    if (content === null || top >= 0) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollBy({ top: top - MARGIN, behavior: still ? "auto" : "smooth" });
  }, [content]);

  return ref;
}
