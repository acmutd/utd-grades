import { useState } from "react";
import { markChanged, readShared, useShareable } from "./share";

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
  function set(next: T) {
    setValue(next);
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

const SWITCH = ["on", "off"] as const;

export function useSwitch(name: string, initial: boolean) {
  const [value, set] = usePreference(name, SWITCH, initial ? "on" : "off");
  return [value === "on", (on: boolean) => set(on ? "on" : "off")] as const;
}
