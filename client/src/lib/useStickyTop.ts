import { useEffect, useRef, useState } from "react";

const MARGIN = 24;

/**
 * For a sticky element that can be taller than the window: the `top` that keeps it still when it fits, and otherwise
 * lets it scroll until its end is in view.
 */
export function useStickyTop<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [top, setTop] = useState(MARGIN);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () =>
      setTop(Math.min(MARGIN, window.innerHeight - element.offsetHeight - MARGIN));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return { ref, top };
}
