import { cn } from "@/lib/cn";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import { usePanel } from "@/lib/usePanel";
import { useDbStatus } from "@/lib/db";
import {
  getSuggestionIndex,
  SEARCH_EXAMPLES,
  SEARCH_PLACEHOLDER,
  suggest,
  suggestClosest,
} from "@/lib/suggest";
import type { ResultsQuery } from "@/lib/resultsQuery";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search, X } from "lucide-react";
import { type KeyboardEvent, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

export const SEARCH_BAR_ID = "search-bar";

interface Option {
  key: string;
  label: string;
  detail?: string | undefined;
  /** What kind of thing it is. */
  what: string;
  search: string;
  who?: string | undefined;
}

interface SearchBoxProps {
  initialValue?: string;
  size?: "regular" | "large";
  /** A second one on the same page. */
  repeated?: boolean;
}

/** In pixels: between the search bar and its list, and between the list and the edge of the window. */
const LIST_GAP = 8;
const EDGE = 16;
/** The list is at least this high, with a few things to pick. */
const LEAST = 180;

export function SearchBox({ initialValue = "", size = "regular", repeated = false }: SearchBoxProps) {
  const [value, setValue] = useState(initialValue);
  const [shownFor, setShownFor] = useState(initialValue);
  const [listOpen, setListOpen] = useState(false);
  // On phones it fills the screen, since the keyboard would cover a list in the middle of the page.
  const wide = useMediaQuery(WIDE_QUERY);
  const [screenOpen, setScreenOpen] = usePanel(repeated ? "search again" : "search");
  const full = screenOpen && !wide;
  const [wasFull, setWasFull] = useState(full);
  const open = wide ? listOpen : full;
  const setOpen = wide ? setListOpen : setScreenOpen;
  const [active, setActive] = useState(-1);
  // Until they type, the list shows what can be searched for.
  const [typed, setTyped] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const navigate = useNavigate();
  const large = size === "large";

  // Follow the URL when it changes underneath us (back button, picking a course from a list).
  if (initialValue !== shownFor) {
    setShownFor(initialValue);
    setValue(initialValue);
    setTyped(false);
  }

  // However it was closed, what was typed but not searched for goes away.
  if (full !== wasFull) {
    setWasFull(full);
    if (!full) {
      setValue(initialValue);
      setTyped(false);
      setActive(-1);
    }
  }

  const db = useDbStatus();
  const index = useMemo(() => (typeof db === "string" ? null : getSuggestionIndex(db)), [db]);
  const deferredValue = useDeferredValue(value);
  const matches = useMemo(() => (index ? suggest(index, deferredValue) : []), [index, deferredValue]);
  const closest = useMemo(
    () => (index && matches.length === 0 ? suggestClosest(index, deferredValue) : []),
    [index, matches, deferredValue]
  );
  const suggestions = matches.length > 0 ? matches : closest;
  const showsExamples = !typed || value.trim() === "";
  const options: Option[] = showsExamples
    ? SEARCH_EXAMPLES.map(({ search, what }) => ({ key: search, label: search, what, search }))
    : suggestions.map(({ kind, label, detail, search, who }) => ({
        key: `${kind}:${who ?? search}`,
        label,
        detail: kind === "course" ? detail : undefined,
        what: kind === "course" ? "Course" : "Professor",
        search,
        who,
      }));
  const showList = open && options.length > 0;
  const heading = showsExamples ? "You can search for" : closest.length > 0 ? "Did you mean" : null;
  // Searching works while they load too, so this is only about the suggestions.
  const notice =
    !open || showsExamples || index
      ? null
      : db === "failed"
        ? "The grades didn't load. Check your connection, then reload the page."
        : "Loading grades…";

  useEffect(() => {
    if (!full) return;
    const input = inputRef.current;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      input?.blur();
    };
  }, [full]);

  // In the middle of the page, a short window doesn't have room for all of the list. Then it scrolls by itself.
  const listRef = useRef<HTMLDivElement>(null);
  const floats = open && !full;
  useLayoutEffect(() => {
    if (!floats) return;
    const fit = () => {
      const room = innerHeight - inputRef.current!.getBoundingClientRect().bottom - LIST_GAP - EDGE;
      listRef.current!.style.maxHeight = `${Math.max(LEAST, room)}px`;
    };
    const list = listRef.current!;
    fit();
    addEventListener("resize", fit);
    addEventListener("scroll", fit, { passive: true });
    return () => {
      removeEventListener("resize", fit);
      removeEventListener("scroll", fit);
      list.style.maxHeight = "";
    };
  }, [floats]);

  function go(search: string, who?: string) {
    if (!search.trim()) return;
    setListOpen(false);
    setActive(-1);
    setTyped(false);
    setValue(search);
    inputRef.current?.blur();
    void navigate({
      to: "/results",
      // Going back from the results shouldn't open the search again.
      replace: full,
      // How the list is shown carries over to the next search. What was selected in it doesn't.
      search: (current: Partial<ResultsQuery>) => ({
        search: search.trim(),
        who,
        sortField: current.sortField,
        sortDirection: current.sortDirection,
        nextSem: current.nextSem,
      }),
    });
  }

  const pick = (option: Option) => go(option.search, option.who);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // One extra stop, -1, for going back to what was typed.
      const stops = options.length + 1;
      setActive((current) => ((current + 1 + step + stops) % stops) - 1);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    // Holds its place in the page while the search fills the screen.
    <div className={large ? "h-15" : "h-11.5"}>
      <form
        role="search"
        aria-label={repeated ? "Search again" : undefined}
        // Its own layer, for moving between pages, has to stay above the page for the suggestions.
        className={cn(
          full
            ? "fixed inset-0 z-50 flex flex-col bg-bg pt-[max(0.5rem,env(safe-area-inset-top))]"
            : "relative z-30",
          !repeated && !full && "[view-transition-name:search]"
        )}
        onSubmit={(event) => {
          event.preventDefault();
          const option = showList ? options[active] : undefined;
          if (option) pick(option);
          else go(value);
        }}
      >
        <div className={cn("relative", full && "flex items-center gap-1 border-b border-line px-2 pb-2")}>
          {full && (
            <button
              type="button"
              aria-label="Close search"
              onClick={() => setOpen(false)}
              className="grid size-11 shrink-0 place-items-center rounded-full active:bg-raised"
            >
              <ArrowLeft className="size-5.5" aria-hidden />
            </button>
          )}
          <input
            ref={inputRef}
            // On the landing page, searching is what they came for. On touch screens it would open the keyboard.
            autoFocus={large && !repeated && matchMedia("(hover: hover) and (pointer: fine)").matches}
            id={repeated ? undefined : SEARCH_BAR_ID}
            type="text"
            role="combobox"
            aria-label="Search for a course or professor"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            placeholder={full ? "Course or professor" : `ex. ${SEARCH_PLACEHOLDER}`}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setTyped(true);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={(event) => event.target.select()}
            onClick={() => setOpen(true)}
            // Hiding the keyboard to see more of the list shouldn't close it.
            onBlur={() => setListOpen(false)}
            onKeyDown={handleKeyDown}
            className={cn(
              "w-full rounded-full border-[1.5px] border-field bg-bg text-ellipsis placeholder:text-muted max-wide:placeholder:tracking-tight focus:border-link focus:outline-none",
              full
                ? "h-11.5 min-w-0 flex-1 border-transparent pr-12 pl-1 text-lg focus:border-transparent"
                : large
                ? "h-15 pr-15 pl-5 text-base wide:pr-16 wide:pl-6.5 wide:text-lg"
                : "h-11.5 pr-13 pl-5 text-base"
            )}
          />
          {full ? (
            value && (
              <button
                type="button"
                aria-label="Clear"
                // Keeps the keyboard open.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setValue("");
                  setTyped(true);
                  inputRef.current?.focus();
                }}
                className="absolute top-0 right-2 grid size-11 place-items-center rounded-full text-muted active:bg-raised"
              >
                <X className="size-5" aria-hidden />
              </button>
            )
          ) : (
            <button
              type="submit"
              aria-label="Search"
              className={cn(
                "absolute grid size-11 place-items-center rounded-full transition",
                large ? "top-2 right-2 bg-brand text-white hover:opacity-85" : "top-px right-1 hover:bg-raised"
              )}
            >
              <Search className={large ? "size-5.5" : "size-5"} aria-hidden />
            </button>
          )}
        </div>
        <div
          ref={listRef}
          hidden={!showList && !notice}
          // mousedown would blur the input, closing the list before the click lands
          onMouseDown={(event) => event.preventDefault()}
          className={
            full
              ? "min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
              : "absolute inset-x-0 top-full mt-2 origin-top animate-pop-in overflow-y-auto overscroll-contain rounded-3xl border border-line bg-card p-2 shadow-2xl"
          }
        >
          {notice && (
            <p role="status" className="px-3.5 py-3 text-muted">
              {notice}
            </p>
          )}
          {heading && (
            <p id={`${listId}-title`} className="px-3.5 pt-2 pb-1 text-sm text-muted">
              {heading}
            </p>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label={heading ? undefined : "Suggestions"}
            aria-labelledby={heading ? `${listId}-title` : undefined}
          >
            {options.map((option, i) => (
              <li
                key={option.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(option)}
                className={cn(
                  "flex min-h-12 items-center justify-between gap-3 rounded-2xl px-3.5 transition-colors duration-150 wide:min-h-10",
                  full && "min-h-14 active:bg-card",
                  i === active && "bg-raised"
                )}
              >
                {/* On phones, a course's title goes below its code, where there's room for more of it. */}
                <span className={showsExamples ? "py-1.5" : "min-w-0 truncate"}>
                  <b>{option.label}</b>{" "}
                  <span className={cn(full && "block truncate text-sm text-muted")}>{option.detail}</span>
                </span>
                <span className="shrink-0 text-sm text-muted">{option.what}</span>
              </li>
            ))}
          </ul>
        </div>
        {full && !showList && value.trim() !== "" && index && (
          <p role="status" className="px-5.5 py-5 text-muted">
            Nothing starts with “{value.trim()}”.
          </p>
        )}
      </form>
    </div>
  );
}
