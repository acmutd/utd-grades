import { cn } from "@/lib/cn";
import { useDbIfReady } from "@/lib/db";
import { getSuggestionIndex, suggest, type Suggestion } from "@/lib/suggest";
import type { ResultsQuery } from "@/lib/resultsQuery";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

interface SearchBoxProps {
  initialValue?: string;
  size?: "regular" | "large";
}

export function SearchBox({ initialValue = "", size = "regular" }: SearchBoxProps) {
  const [value, setValue] = useState(initialValue);
  const [shownFor, setShownFor] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const navigate = useNavigate();

  // Follow the URL when it changes underneath us (back button, picking a course from a list).
  if (initialValue !== shownFor) {
    setShownFor(initialValue);
    setValue(initialValue);
  }

  const db = useDbIfReady();
  const index = useMemo(() => (db ? getSuggestionIndex(db) : null), [db]);
  const deferredValue = useDeferredValue(value);
  const suggestions = useMemo(() => (index ? suggest(index, deferredValue) : []), [index, deferredValue]);
  const showList = open && suggestions.length > 0;

  function go(search: string, who?: string) {
    if (!search.trim()) return;
    setOpen(false);
    setActive(-1);
    setValue(search);
    inputRef.current?.blur();
    void navigate({
      to: "/results",
      // How the list is shown carries over to the next search. What was selected in it doesn't.
      search: (current: Partial<ResultsQuery>) => ({
        search: search.trim(),
        who,
        view: current.view,
        sortField: current.sortField,
        sortDirection: current.sortDirection,
        filterField: current.filterField,
        filterMinValue: current.filterMinValue,
        nextSem: current.nextSem,
      }),
    });
  }

  const pick = (suggestion: Suggestion) => go(suggestion.search, suggestion.who);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // One extra stop, -1, for going back to what was typed.
      const stops = suggestions.length + 1;
      setActive((current) => ((current + 1 + step + stops) % stops) - 1);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <form
      role="search"
      // Its own layer, for moving between pages, has to stay above the page for the suggestions.
      className="relative z-30 [view-transition-name:search]"
      onSubmit={(event) => {
        event.preventDefault();
        const suggestion = showList ? suggestions[active] : undefined;
        if (suggestion) pick(suggestion);
        else go(value);
      }}
    >
      <input
        ref={inputRef}
        // On the landing page, searching is what they came for. On touch screens it would open the keyboard.
        autoFocus={size === "large" && matchMedia("(hover: hover) and (pointer: fine)").matches}
        id="search-bar"
        type="text"
        role="combobox"
        aria-label="Search for a course or professor"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder="Course or professor"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(event) => event.target.select()}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full rounded-full border-[1.5px] border-field bg-bg placeholder:text-muted focus:border-fg focus:outline-none",
          size === "large" ? "h-15 pr-16 pl-6.5 text-lg" : "h-11.5 pr-13 pl-5 text-base"
        )}
      />
      <button
        type="submit"
        aria-label="Search"
        className={cn(
          "absolute grid size-11 place-items-center rounded-full transition",
          size === "large" ? "top-2 right-2 bg-fg text-bg hover:opacity-85" : "top-px right-1 hover:bg-raised"
        )}
      >
        <Search className={size === "large" ? "size-5.5" : "size-5"} aria-hidden />
      </button>
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        hidden={!showList}
        className="absolute inset-x-0 top-full mt-2 origin-top animate-pop-in rounded-3xl border border-line bg-card p-2 shadow-2xl"
      >
        {suggestions.map((suggestion, i) => (
          <li
            key={`${suggestion.kind}:${suggestion.who ?? suggestion.search}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // mousedown would blur the input, closing the list before the click lands
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(suggestion)}
            className={cn(
              "flex min-h-12 items-center justify-between gap-3 rounded-2xl px-3.5 transition-colors duration-150",
              i === active && "bg-raised"
            )}
          >
            <span className="truncate">
              <b>{suggestion.label}</b> {suggestion.kind === "course" && suggestion.detail}
            </span>
            <span className="shrink-0 text-sm text-muted">
              {suggestion.kind === "course" ? "Course" : "Professor"}
            </span>
          </li>
        ))}
      </ul>
    </form>
  );
}
