import { useSyncExternalStore } from "react";

/** Matches --breakpoint-wide in styles.css. */
export const WIDE_QUERY = "(min-width: 56.25rem)";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches
  );
}
