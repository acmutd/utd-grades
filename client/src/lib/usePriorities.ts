import { useMemo } from "react";
import { DEFAULT_PRIORITIES, PRIORITIES, type Priority } from "./rank";
import { usePreference } from "./usePreference";

const DEFAULT = DEFAULT_PRIORITIES.join(",");
// Every combination, so that whichever is chosen can be remembered.
const COMBINATIONS = Array.from({ length: 1 << PRIORITIES.length }, (_, bits) =>
  PRIORITIES.filter((_, i) => bits & (1 << i))
    .map(({ key }) => key)
    .join(",")
).slice(1);

/** What the student cares about, and a way to change one of them. */
export function usePriorities() {
  const [value, setValue] = usePreference("priorities", COMBINATIONS, DEFAULT);
  const chosen = useMemo(() => new Set(value.split(",") as Priority[]), [value]);
  const set = (key: Priority, on: boolean) => {
    const next = PRIORITIES.filter((p) => (p.key === key ? on : chosen.has(p.key))).map((p) => p.key);
    // At least one has to matter.
    if (next.length > 0) setValue(next.join(","));
  };
  return [chosen, set] as const;
}
