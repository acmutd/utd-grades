import { markChanged, readSharedList, useShareable } from "@/lib/share";
import { formatCount } from "@/lib/stats";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { IconButton } from "./icon-button";

interface PagerProps {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
}

/**
 * Splits a list into pages. Starts over when the list changes, and follows the selected item to its page, wherever it
 * was selected from.
 */
export function usePager<T>(
  items: T[],
  size: number,
  getKey: (item: T) => string | number,
  selected?: string | number,
  /** What shared links call its page. Null leaves it out, for lists inside of other ones. */
  shareAs: string | null = "page"
) {
  const list = items.map(getKey).join("|");
  const at = selected === undefined ? -1 : items.findIndex((item) => getKey(item) === selected);
  const [state, setState] = useState(() => {
    const shared = Number((shareAs && readSharedList(shareAs)) ?? NaN);
    const exists = Number.isInteger(shared) && shared >= 0 && shared * size < items.length;
    return exists ? { list, selected, page: shared } : { list: "", selected, page: 0 };
  });

  let { page } = state;
  if (state.list !== list || state.selected !== selected) {
    if (at >= 0) page = Math.floor(at / size);
    else if (state.list !== list) page = 0;
    setState({ list, selected, page });
  }

  // Where it would be without anyone moving it.
  const usual = at >= 0 ? Math.floor(at / size) : 0;
  useShareable(shareAs, page === usual ? null : String(page));

  const start = page * size;
  return {
    visible: items.slice(start, start + size),
    start,
    pager: {
      page,
      size,
      total: items.length,
      onPage: (next: number) => {
        setState({ list, selected, page: next });
        if (shareAs) markChanged(shareAs);
      },
    },
  };
}

/** Moves between pages. Nothing when it all fits on one. */
export function Pager({ page, size, total, onPage }: PagerProps) {
  if (total <= size) return null;
  const start = page * size;
  const end = Math.min(total, start + size);
  return (
    <motion.div
      layout="position"
      role="group"
      aria-label="Pages"
      className="mt-3 flex items-center justify-end gap-2"
    >
      <span role="status" className="mr-1 text-sm text-muted tabular-nums">
        {formatCount(start + 1)}–{formatCount(end)} of {formatCount(total)}
      </span>
      <IconButton
        aria-label="Previous page"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        className="disabled:opacity-35 disabled:hover:bg-transparent"
      >
        <ChevronLeft className="size-4.5" aria-hidden />
      </IconButton>
      <IconButton
        aria-label="Next page"
        disabled={end === total}
        onClick={() => onPage(page + 1)}
        className="disabled:opacity-35 disabled:hover:bg-transparent"
      >
        <ChevronRight className="size-4.5" aria-hidden />
      </IconButton>
    </motion.div>
  );
}
