import { useEffect, type RefObject } from "react";

/**
 * Moves everything with a data-depth away from the mouse, by that share of how far it is from the middle of the screen.
 * With different depths, some of it seems closer.
 */
export function useMouseDepth(area: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const layers = [...area.current!.querySelectorAll<HTMLElement>("[data-depth]")];
    let frame = 0;
    const move = (x: number, y: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const layer of layers) {
          const depth = -Number(layer.dataset["depth"]);
          layer.style.transform = `translate3d(${x * depth}px, ${y * depth}px, 0)`;
        }
      });
    };
    const follow = (event: PointerEvent) => {
      // Touches would only make it jump.
      if (event.pointerType === "mouse") move(event.clientX - innerWidth / 2, event.clientY - innerHeight / 2);
    };
    const settle = () => move(0, 0);
    addEventListener("pointermove", follow, { passive: true });
    document.documentElement.addEventListener("pointerleave", settle);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", settle);
    };
  }, [area]);
}
