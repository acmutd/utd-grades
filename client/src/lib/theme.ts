import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const listeners = new Set<() => void>();

// index.html sets data-theme before first paint; from then on the attribute is the source of truth.
function getTheme(): Theme {
  return document.documentElement.dataset["theme"] === "light" ? "light" : "dark";
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset["theme"] = theme;
  listeners.forEach((listener) => listener());
}

// Follow changes made in other tabs.
window.addEventListener("storage", (event) => {
  if (event.key === "theme" && (event.newValue === "light" || event.newValue === "dark")) {
    applyTheme(event.newValue);
  }
});

export function toggleTheme() {
  const theme = getTheme() === "light" ? "dark" : "light";
  applyTheme(theme);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage can be blocked; the theme still applies to this visit
  }
}

export function useTheme(): Theme {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getTheme);
}
