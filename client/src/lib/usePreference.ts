import { useState } from "react";

/** A chart setting that's remembered between visits. */
export function usePreference<T extends string>(name: string, options: readonly T[], initial: T) {
  const key = `chart:${name}`;
  const [value, setValue] = useState<T>(() => {
    try {
      return options.find((option) => option === localStorage.getItem(key)) ?? initial;
    } catch {
      return initial; // storage can be blocked
    }
  });
  function set(next: T) {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // it still applies to this visit
    }
  }
  return [value, set] as const;
}

const SWITCH = ["on", "off"] as const;

export function useSwitch(name: string, initial: boolean) {
  const [value, set] = usePreference(name, SWITCH, initial ? "on" : "off");
  return [value === "on", (on: boolean) => set(on ? "on" : "off")] as const;
}
