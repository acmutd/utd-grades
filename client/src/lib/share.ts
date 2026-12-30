import { useEffect, useId } from "react";

/**
 * Most of what's on the results page is in its URL. The rest, like how a chart is set up, is remembered on the device
 * or not at all, so it's in one extra parameter: "show=compare-lines.page-1". Settings that are left out are at their
 * default, whatever the person opening the link has theirs set to.
 */
const PARAM = "show";
/** For when everything is at its default. */
const DEFAULTS = "default";

export type Settings = Map<string, string>;

export function encodeSettings(settings: Settings): string {
  // Only the names are known not to have a dot.
  const encode = (value: string) => encodeURIComponent(value).replaceAll(".", "%2E");
  return [...settings].map(([name, value]) => `${name}-${encode(value)}`).join(".") || DEFAULTS;
}

export function decodeSettings(text: string): Settings {
  const settings: Settings = new Map();
  for (const part of text.split(".")) {
    const split = part.indexOf("-");
    if (split <= 0) continue;
    try {
      settings.set(part.slice(0, split), decodeURIComponent(part.slice(split + 1)));
    } catch {
      // The link got cut off or changed. The rest of it can still work.
    }
  }
  return settings;
}

const getParams = () => new URLSearchParams(typeof location === "undefined" ? "" : location.search);
const start = getParams();
const opened = start.has(PARAM) ? decodeSettings(start.get(PARAM)!) : null;
/** What was changed since, so it's no longer up to the link. */
const changed = new Set<string>();

// Going back to a page, or reloading it, isn't the same as opening someone else's link to it.
const ownKey = () => `own:${location.href}`;
const isOwn = (() => {
  try {
    return sessionStorage.getItem(ownKey()) !== null;
  } catch {
    return false; // storage can be blocked
  }
})();

const isStart = () => getParams().get("search") === start.get("search");

function markOwn() {
  // What a link leaves out stays at its default, also after reloading.
  if (opened && !isOwn && isStart()) return;
  try {
    sessionStorage.setItem(ownKey(), "1");
  } catch {
    // Reloading then goes by the defaults, like for everyone else.
  }
}

/**
 * What the link that was opened says about a setting: its value, or null for the default. Undefined if it's not up to
 * the link: there was none, it was changed since, this is another search, or it's their own page that they reloaded.
 */
export function readShared(name: string): string | null | undefined {
  if (!opened || changed.has(name) || !isStart()) return undefined;
  return opened.get(name) ?? (isOwn ? undefined : null);
}

/** Which list is on the page. */
const describeList = (params: URLSearchParams) =>
  ["search", "who", "area", "semester", "nextSem"].map((name) => params.get(name) ?? "").join("|");

/** Like readShared, for what's only about the list that was shared, like its page. */
export const readSharedList = (name: string) =>
  describeList(getParams()) === describeList(start) ? readShared(name) : undefined;

/** Every setting that's on the page. Null is its default. */
const shown = new Map<string, { name: string; value: string | null }>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** A moment later, since a lot can change at once. */
function sync() {
  clearTimeout(timer);
  timer = setTimeout(() => listeners.forEach((listener) => listener()), 50);
}

/** Keeps a setting in the URL while it's on the page. No name leaves it out. */
export function useShareable(name: string | null, value: string | null) {
  const id = useId();
  useEffect(() => {
    if (name === null) return;
    shown.set(id, { name, value });
    sync();
    return () => {
      shown.delete(id);
      sync();
    };
  }, [id, name, value]);
}

/** To call when the person changes a setting. */
export const markChanged = (name: string) => void changed.add(name);

function describeSettings(): string {
  const settings: Settings = new Map();
  for (const { name, value } of shown.values()) if (value !== null) settings.set(name, value);
  return encodeSettings(new Map([...settings].sort(([a], [b]) => a.localeCompare(b))));
}

/**
 * Keeps the URL a link to exactly what's on the page, so it can be copied from the address bar. The query is everything
 * in the URL.
 */
export function useSharedUrl(query: { show?: string }, setShow: (show: string) => void) {
  useEffect(() => {
    const listener = () => {
      // Still loading, or there's nothing to share.
      if (shown.size === 0) return;
      const now = describeSettings();
      if (now === query.show) markOwn();
      else setShow(now);
    };
    listeners.add(listener);
    sync();
    return () => void listeners.delete(listener);
  }, [query, setShow]);
}
