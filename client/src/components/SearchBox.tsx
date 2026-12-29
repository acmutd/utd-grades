import { cn } from "@/lib/cn";
import { useDbIfReady } from "@/lib/db";
import { getSuggestionIndex, SEARCH_EXAMPLES, suggest } from "@/lib/suggest";
import type { ResultsQuery } from "@/lib/resultsQuery";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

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

export function SearchBox({ initialValue = "", size = "regular", repeated = false }: SearchBoxProps) {
  const [value, setValue] = useState(initialValue);
  const [shownFor, setShownFor] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Until they type, the list shows what can be searched for.
  const [typed, setTyped] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const navigate = useNavigate();

  // Follow the URL when it changes underneath us (back button, picking a course from a list).
  if (initialValue !== shownFor) {
    setShownFor(initialValue);
    setValue(initialValue);
    setTyped(false);
  }

  const db = useDbIfReady();
  const index = useMemo(() => (db ? getSuggestionIndex(db) : null), [db]);
  const deferredValue = useDeferredValue(value);
  const suggestions = useMemo(() => (index ? suggest(index, deferredValue) : []), [index, deferredValue]);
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

  function go(search: string, who?: string) {
    if (!search.trim()) return;
    setOpen(false);
    setActive(-1);
    setTyped(false);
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
    <form
      role="search"
      aria-label={repeated ? "Search again" : undefined}
      // Its own layer, for moving between pages, has to stay above the page for the suggestions.
      className={cn("relative z-30", !repeated && "[view-transition-name:search]")}
      onSubmit={(event) => {
        event.preventDefault();
        const option = showList ? options[active] : undefined;
        if (option) pick(option);
        else go(value);
      }}
    >
      <input
        ref={inputRef}
        // On the landing page, searching is what they came for. On touch screens it would open the keyboard.
        autoFocus={size === "large" && !repeated && matchMedia("(hover: hover) and (pointer: fine)").matches}
        id={repeated ? undefined : "search-bar"}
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
          setTyped(true);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(event) => event.target.select()}
        onClick={() => setOpen(true)}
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
      <div
        hidden={!showList}
        // mousedown would blur the input, closing the list before the click lands
        onMouseDown={(event) => event.preventDefault()}
        className={cn(
          "absolute inset-x-0 animate-pop-in rounded-3xl border border-line bg-card p-2 shadow-2xl",
          // The second one is at the bottom of the page, with no room below it.
          repeated ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top"
        )}
      >
        {showsExamples && (
          <p id={`${listId}-title`} className="px-3.5 pt-2 pb-1 text-sm text-muted">
            You can search for
          </p>
        )}
        <ul
          id={listId}
          role="listbox"
          aria-label={showsExamples ? undefined : "Suggestions"}
          aria-labelledby={showsExamples ? `${listId}-title` : undefined}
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
                "flex min-h-12 items-center justify-between gap-3 rounded-2xl px-3.5 transition-colors duration-150",
                i === active && "bg-raised"
              )}
            >
              <span className={showsExamples ? "py-1.5" : "truncate"}>
                <b>{option.label}</b> {option.detail}
              </span>
              <span className="shrink-0 text-sm text-muted">{option.what}</span>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}
