import { useEffect, useState } from "react";
import { markChanged, readShared, useShareable } from "./share";

/** Everything on the page that uses a setting, by its name. The course's graph and a professor's change together. */
const users = new Map<string, Set<(value: string) => void>>();

/** A setting that's remembered between visits. Shared links have it too, but don't change what's remembered. */
export function usePreference<T extends string>(name: string, options: readonly T[], initial: T) {
  const key = `chart:${name}`;
  const [value, setValue] = useState<T>(() => {
    const shared = readShared(name);
    if (shared !== undefined) return options.find((option) => option === shared) ?? initial;
    try {
      return options.find((option) => option === localStorage.getItem(key)) ?? initial;
    } catch {
      return initial; // storage can be blocked
    }
  });
  useShareable(name, value === initial ? null : value);
  useEffect(() => {
    const change = (next: string) => setValue(next as T);
    const all = users.get(name) ?? new Set();
    users.set(name, all.add(change));
    return () => void all.delete(change);
  }, [name]);
  function set(next: T) {
    users.get(name)?.forEach((change) => change(next));
    markChanged(name);
    try {
      localStorage.setItem(key, next);
    } catch {
      // it still applies to this visit
    }
  }
  return [value, set] as const;
}

/** Something that's only remembered in shared links. */
export function useSharedState(name: string, initial: string | null = null) {
  const [value, setValue] = useState(() => readShared(name) ?? initial);
  useShareable(name, value);
  function set(next: string | null) {
    setValue(next);
    markChanged(name);
  }
  return [value, set] as const;
}
