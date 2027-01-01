import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
/** "browser" follows the browser's setting, also when it changes. */
export type ThemeMode = "browser" | Theme;

const KEY = "theme";
const listeners = new Set<() => void>();
const prefersLight = matchMedia("(prefers-color-scheme: light)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Only light and dark are stored: having nothing stored means following the browser.
const toMode = (stored: string | null): ThemeMode =>
  stored === "light" || stored === "dark" ? stored : "browser";

function loadMode(): ThemeMode {
  try {
    return toMode(localStorage.getItem(KEY));
  } catch {
    return "browser"; // storage can be blocked
  }
}

let mode = loadMode();

/** Shows the mode's theme. index.html does the same before first paint. */
function apply(next: ThemeMode, from?: Element) {
  const theme: Theme = next === "browser" ? (prefersLight.matches ? "light" : "dark") : next;
  const update = () => {
    mode = next;
    document.documentElement.dataset["theme"] = theme;
    listeners.forEach((listener) => listener());
  };
  if (theme === document.documentElement.dataset["theme"]) update();
  else animate(update, from);
}

let running: ViewTransition | null = null;

/** The new theme spreads out from an element, or fades in if there isn't one. */
function animate(update: () => void, from?: Element) {
  if (!("startViewTransition" in document) || reducedMotion.matches) {
    update();
    return;
  }
  const root = document.documentElement;
  // See styles.css for what this does.
  root.dataset["themeChange"] = from ? "spread" : "fade";
  const transition = document.startViewTransition(update);
  running = transition;

  if (from) {
    const { left, top, width, height } = from.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    transition.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
        )
      )
      .catch(() => {
        // It was skipped, for example because the tab is hidden. The theme still changes.
      });
  }
  void transition.finished.finally(() => {
    // Unless another change has started since.
    if (running === transition) delete root.dataset["themeChange"];
  });
}

prefersLight.addEventListener("change", () => {
  if (mode === "browser") apply(mode);
});

// Follow changes made in other tabs. The key is null when everything was cleared.
window.addEventListener("storage", (event) => {
  if (event.key === KEY || event.key === null) apply(toMode(event.newValue));
});

/** @param from what was clicked */
export function setThemeMode(next: ThemeMode, from?: Element) {
  apply(next, from);
  try {
    if (next === "browser") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // storage can be blocked; the theme still applies to this visit
  }
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mode
  );
}
