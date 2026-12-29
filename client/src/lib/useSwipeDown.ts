import { useEffect, useEffectEvent, type RefObject } from "react";

/** How far to swipe to let go, in pixels, or how fast, in pixels per millisecond. */
const FAR = 120;
const FAST = 0.5;

/** Lets a panel at the bottom of the screen be swiped away. Swiping down inside it only counts once it's scrolled up. */
export function useSwipeDown(element: RefObject<HTMLElement | null>, active: boolean, onSwipe: () => void) {
  const handleSwipe = useEffectEvent(onSwipe);

  useEffect(() => {
    const panel = element.current;
    if (!active || !panel) return;
    let start: { x: number; y: number; time: number } | null = null;
    let dragging = false;

    function handleStart(event: TouchEvent) {
      const touch = event.touches[0]!;
      dragging = false;
      start =
        event.touches.length === 1 && panel!.scrollTop <= 0
          ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
          : null;
    }
    function handleMove(event: TouchEvent) {
      if (!start) return;
      const down = event.touches[0]!.clientY - start.y;
      const across = Math.abs(event.touches[0]!.clientX - start.x);
      if (!dragging) {
        if (Math.max(Math.abs(down), across) < 8) return;
        // It's scrolling, or swiping something sideways.
        if (down <= across) {
          start = null;
          return;
        }
        dragging = true;
        panel!.style.transition = "none";
      }
      event.preventDefault();
      panel!.style.transform = `translateY(${Math.max(0, down)}px)`;
    }
    function handleEnd(event: TouchEvent) {
      if (!start || !dragging) return;
      const down = event.changedTouches[0]!.clientY - start.y;
      const speed = down / Math.max(1, event.timeStamp - start.time);
      start = null;
      // Closing animates from wherever it was let go.
      if (event.type === "touchend" && (down > FAR || (down > 30 && speed > FAST))) {
        handleSwipe();
      } else {
        panel!.style.transition = "transform 250ms var(--ease-smooth)";
        panel!.style.transform = "";
      }
    }

    panel.addEventListener("touchstart", handleStart, { passive: true });
    panel.addEventListener("touchmove", handleMove, { passive: false });
    panel.addEventListener("touchend", handleEnd);
    panel.addEventListener("touchcancel", handleEnd);
    return () => {
      panel.removeEventListener("touchstart", handleStart);
      panel.removeEventListener("touchmove", handleMove);
      panel.removeEventListener("touchend", handleEnd);
      panel.removeEventListener("touchcancel", handleEnd);
    };
  }, [element, active]);
}
