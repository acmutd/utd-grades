import type { ChartType } from "@/lib/chartOptions";
import { cn } from "@/lib/cn";
import { shareOfAs } from "@/lib/grades";
import { describeStrengths, FEW_STUDENTS, markBest, type Best, type Mark, type RankedGroup } from "@/lib/rank";
import { formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import { ChevronDown, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, type CSSProperties } from "react";
import { BestMark } from "./BestMark";
import { MiniGraph } from "./charts/MiniGraph";
import { Checkbox } from "./ui/checkbox";
import { SectionRows } from "./SectionRows";
import { Explain, Hint } from "./ui/tooltip";

interface GroupRowProps {
  group: RankedGroup;
  best: Best;
  average: Best;
  /** Shows a column for Rate My Professors. */
  rated: boolean;
  /** What the list is sorted by. */
  sort: string;
  /** How the small graph looks. */
  graph: ChartType;
  /** The most common grade's share in the whole list, so that the graphs can be compared. */
  tallest: number | undefined;
  /** First in the ranking. */
  top: boolean;
  /** First on the page. On phones, that's the one that explains its numbers. */
  first: boolean;
  /** What to say about a row that has no grades yet. */
  emptyText: string;
  selected: boolean;
  selectedSectionId: number | undefined;
  compared: boolean;
  expanded: boolean;
  /** Phones only: tapping the row ticks it, instead of opening it. */
  picking: boolean;
  onSelect: () => void;
  onSelectSection: (id: number) => void;
  onCompare: (compare: boolean) => void;
  onExpand: () => void;
}

/** The name, the graph and the numbers. */
const COLUMNS =
  "[--graph:76px] [--number:46px] wide:[--graph:88px] wide:[--number:52px] min-[75rem]:[--graph:136px] min-[75rem]:[--number:56px] wide:grid-cols-[minmax(0,1fr)_var(--graph)_var(--numbers)]";
/** On phones, there's also an arrow, except while picking. */
const NARROW_COLUMNS = "grid-cols-[minmax(0,1fr)_var(--graph)_var(--numbers)_20px]";
const PICKING_COLUMNS = "grid-cols-[minmax(0,1fr)_var(--graph)_var(--numbers)]";

const RMP = "Quality out of 5 on Rate My Professors.";

const formatShare = (share: number | null) => (share === null ? "—" : formatPercent(share));

interface Extra {
  key: "a" | "mean" | "dfw";
  label: string;
  explain: string;
  getValue: (group: RankedGroup) => number | null;
  format: (value: number | null) => string;
}

/** The rest is a click away, but sorting by one of these shows it, or the order wouldn't make sense. */
const EXTRAS: Extra[] = [
  {
    key: "a",
    label: "A's",
    explain: "A+, A or A-, out of everyone who got a letter grade.",
    getValue: (group) => group.a,
    format: formatShare,
  },
  {
    key: "mean",
    label: "GPA",
    explain: "Average GPA of students who got a letter grade.",
    getValue: (group) => group.stats.mean,
    format: formatGpa,
  },
  {
    key: "dfw",
    label: "D/F/W",
    explain: "Got a D or F, or withdrew.",
    getValue: (group) => group.dfw,
    format: formatShare,
  },
];
const sortedBy = (sort: string) => EXTRAS.find(({ key }) => key === sort.split("-")[0]);

function countNumbers(rated: boolean, sort: string) {
  const count = Number(rated) + Number(sortedBy(sort) !== undefined);
  return { "--numbers": count > 0 ? `repeat(${count}, var(--number))` : "0px" } as CSSProperties;
}

interface GroupHeaderProps {
  rated: boolean;
  sort: string;
  /** How many of the rows that can be compared are. Null if there's nothing to compare. */
  compared: "all" | "some" | "none" | null;
  /** Phones only: whether rows are being ticked. */
  picking: boolean;
  onCompareAll: (compare: boolean) => void;
}

/**
 * Ticks everything, and names the columns where there's room to have them. On phones, each number has its name next to
 * it, so this is only there while picking.
 */
export function GroupHeader({ rated, sort, compared, picking, onCompareAll }: GroupHeaderProps) {
  const id = useId();
  const extra = sortedBy(sort);
  return (
    <div
      className={cn(
        "grid-cols-[44px_minmax(0,1fr)] items-center text-sm text-muted wide:grid wide:grid-cols-[44px_minmax(0,1fr)_44px]",
        picking ? "grid" : "hidden"
      )}
    >
      {compared && (
        <Checkbox
          id={id}
          className="w-full"
          checked={compared === "some" ? "indeterminate" : compared === "all"}
          // With only some ticked, it ticks the rest.
          onCheckedChange={(checked) => onCompareAll(checked === true)}
        />
      )}
      <div
        style={countNumbers(rated, sort)}
        className={cn("col-start-2 grid items-center gap-x-1 text-center wide:gap-x-2", PICKING_COLUMNS, COLUMNS)}
      >
        {compared ? (
          <label htmlFor={id} className="cursor-pointer py-2 text-left">
            Select all
          </label>
        ) : (
          <span />
        )}
        <Explain text="How common each grade is, from A+ on the left to F on the right.">Grades</Explain>
        {extra && <Explain text={extra.explain}>{extra.label}</Explain>}
        {rated && <Explain text={RMP}>RMP</Explain>}
      </div>
    </div>
  );
}

interface CellProps {
  label: string;
  /** What the label means. */
  explain?: string | null;
  text: string;
  mark: Mark | null;
  /** Dims numbers that only a few students are behind. */
  shaky?: boolean;
  /** Without its label, for under a header. */
  bare?: boolean;
}

function Cell({ label, explain = null, text, mark, shaky = false, bare = false }: CellProps) {
  return (
    <span className="flex flex-col-reverse items-center gap-0.5">
      <Hint
        text={explain}
        side="bottom"
        className={cn(
          bare ? "sr-only" : "text-xs text-muted wide:sr-only",
          explain && "underline decoration-dotted decoration-1 underline-offset-4"
        )}
      >
        {label}{" "}
      </Hint>
      <BestMark mark={mark} className={cn("text-[17px] font-semibold", shaky && "font-normal text-muted")}>
        {text}
      </BestMark>
    </span>
  );
}

export function GroupRow({
  group,
  best,
  average,
  rated,
  sort,
  graph,
  tallest,
  top,
  first,
  emptyText,
  selected,
  selectedSectionId,
  compared,
  expanded,
  picking,
  onSelect,
  onSelectSection,
  onCompare,
  onExpand,
}: GroupRowProps) {
  const sectionsId = useId();
  const wide = useMediaQuery(WIDE_QUERY);
  const { title, subtitle, sections, stats, rating } = group;
  const { graded, students } = stats;
  // The same count decides what can be marked as the best, so a dimmed number never is.
  const few = graded < FEW_STUDENTS;
  const fact =
    graded > 0
      ? `${few ? "Only " : ""}${pluralize(graded, "grade")}`
      : students > 0
      ? "No letter grades"
      : group.elsewhere
      ? `${emptyText} · ${formatShare(shareOfAs(group.elsewhere))} A's in others`
      : emptyText;
  // How many there were only matters if there aren't a lot, or to whoever asked for it.
  const showsFact = few || sort === "students";
  const quality = rating?.quality_rating || null;
  const extra = sortedBy(sort);
  const empty = graded === 0 && quality === null;
  const gotAnA = group.a === null ? null : `${formatPercent(group.a)} got an A`;
  const comparable = graded > 0;
  const reason = top ? describeStrengths(group) : null;
  const topMatch = top && !picking && (
    <Hint
      text={reason}
      className="shrink-0 animate-[fade-in_300ms] rounded-md bg-brand px-1.5 py-0.5 text-xs font-semibold text-white"
    >
      Top match
    </Hint>
  );

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn("border-t border-line transition-colors", (selected || compared) && "bg-card")}
    >
      <div
        className={cn(
          "grid items-center wide:grid-cols-[44px_minmax(0,1fr)_44px]",
          picking ? "grid-cols-[44px_minmax(0,1fr)]" : "grid-cols-1"
        )}
      >
        {comparable ? (
          <Checkbox
            className={cn("w-full", !picking && "max-wide:hidden")}
            aria-label={`Compare ${title}`}
            checked={compared}
            onCheckedChange={(checked) => onCompare(checked === true)}
          />
        ) : (
          <span className={cn(!picking && "max-wide:hidden")} />
        )}
        <button
          type="button"
          aria-pressed={picking ? compared : selected}
          disabled={picking && !comparable}
          onClick={picking ? () => onCompare(!compared) : onSelect}
          style={countNumbers(rated, sort)}
          className={cn(
            "group grid items-center gap-x-1 text-left wide:min-h-14 wide:gap-x-2",
            picking ? cn("min-h-15 py-2", PICKING_COLUMNS) : cn("min-h-18 py-2.5", NARROW_COLUMNS),
            COLUMNS,
            picking && !comparable && "opacity-50"
          )}
        >
          <span className={cn("min-w-0", empty && "col-start-1 -col-end-2 wide:-col-end-1")}>
            <span className="flex items-center gap-2">
              <span className={cn("truncate font-semibold group-hover:text-link", !picking && "text-[17px]")}>{title}</span>
              {wide && topMatch}
            </span>
            {subtitle && !picking && <span className="block truncate text-sm">{subtitle}</span>}
            {reason && <span className="sr-only">{reason}</span>}
            {showsFact && (
              <span className="block text-sm text-muted">
                {few && comparable ? (
                  <Hint
                    text="Small sample, so take these numbers lightly."
                    // Above, it would cover the name.
                    side="bottom"
                    className="underline decoration-dotted decoration-1 underline-offset-4"
                  >
                    {fact}
                  </Hint>
                ) : (
                  fact
                )}
              </span>
            )}
            {/* Next to the name, it would leave little room for it. */}
            {!wide && topMatch && <span className="mt-1 flex">{topMatch}</span>}
          </span>
          {!empty && (
            <>
              <Hint
                // On phones, a tap should open the row, wherever it is.
                text={wide ? gotAnA : null}
                className={cn("block px-1.5", few && "opacity-50")}
              >
                <MiniGraph type={graph} stats={stats} tallest={tallest} className="h-9 w-full gap-0.5" />
                <span className="sr-only">{gotAnA}</span>
              </Hint>
              {extra && (
                <Cell
                  label={extra.label}
                  bare={picking}
                  explain={first && !picking ? extra.explain : null}
                  text={extra.format(extra.getValue(group))}
                  mark={
                    few
                      ? null
                      : markBest(extra.getValue(group), best[extra.key], average[extra.key], extra.key === "dfw")
                  }
                  shaky={few}
                />
              )}
              {rated && (
                <Cell
                  label="RMP"
                  bare={picking}
                  explain={first && !picking ? RMP : null}
                  text={quality?.toFixed(1) ?? "—"}
                  mark={markBest(quality, best.rating, average.rating)}
                />
              )}
            </>
          )}
          {!picking && <ChevronRight className="col-start-[-2] size-5 text-muted wide:hidden" aria-hidden />}
        </button>
        {sections.length > 0 && (
          <button
            type="button"
            aria-label={`Sections: ${title}`}
            aria-expanded={expanded}
            aria-controls={sectionsId}
            onClick={onExpand}
            className="grid h-11 place-items-center rounded-lg max-wide:hidden"
          >
            <ChevronDown
              className={cn("size-4.5 transition-transform", expanded && "rotate-180")}
              aria-hidden
            />
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="sections"
            id={sectionsId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden max-wide:hidden"
          >
            <div className="px-11 pb-3">
              <SectionRows sections={sections} selectedId={selectedSectionId} onSelect={onSelectSection} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
