import { cn } from "@/lib/cn";
import { describeStrengths, FEW_STUDENTS, markBest, type Best, type Mark, type RankedGroup } from "@/lib/rank";
import { formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { ChevronDown, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId } from "react";
import { BestMark } from "./BestMark";
import { Checkbox } from "./ui/checkbox";
import { SectionRows } from "./SectionRows";
import { Explain, Hint } from "./ui/tooltip";

interface GroupRowProps {
  group: RankedGroup;
  best: Best;
  average: Best;
  /** Shows a column for Rate My Professors. */
  rated: boolean;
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

const COLUMNS = "grid-cols-4 wide:grid-cols-[minmax(0,1fr)_repeat(4,50px)]";
/** While picking on phones, each one is a single line, so that more of them fit. */
const pickingColumns = (rated: boolean) =>
  rated ? "grid-cols-[minmax(0,1fr)_repeat(3,46px)]" : "grid-cols-[minmax(0,1fr)_repeat(2,46px)]";

const DFW = "Got a D or F, or withdrew.";
const RMP = "Quality out of 5 on Rate My Professors.";

interface GroupHeaderProps {
  rated: boolean;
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
export function GroupHeader({ rated, compared, picking, onCompareAll }: GroupHeaderProps) {
  const id = useId();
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
        className={cn(
          "col-start-2 grid items-center gap-x-1 text-center wide:gap-x-2",
          picking ? pickingColumns(rated) : COLUMNS
        )}
      >
        {compared ? (
          <label htmlFor={id} className="cursor-pointer py-2 text-left">
            Select all
          </label>
        ) : (
          <span />
        )}
        <Explain text="Average GPA of students who got a letter grade.">GPA</Explain>
        {!picking && <Explain text="A+, A or A-, out of everyone who got a letter grade.">A&apos;s</Explain>}
        <Explain text={DFW}>D/F/W</Explain>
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
    <span className={cn("flex flex-col-reverse wide:items-center", bare ? "items-center" : "items-start")}>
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
  const { title, subtitle, sections, stats, rating } = group;
  const { graded, students, mean } = stats;
  // The same count decides what can be marked as the best, so a dimmed number never is.
  const few = graded < FEW_STUDENTS;
  const fact =
    graded > 0
      ? `${few ? "Only " : ""}${pluralize(graded, "grade")}`
      : students > 0
      ? "No letter grades"
      : group.elsewhere
      ? `${emptyText} · ${formatGpa(group.elsewhere.mean)} GPA in others`
      : emptyText;
  const quality = rating?.quality_rating || null;
  const comparable = graded > 0;
  const reason = top ? describeStrengths(group) : null;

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
          className={cn(
            "group grid text-left wide:items-center wide:gap-x-2 wide:py-3",
            picking
              ? cn("min-h-15 items-center gap-x-1 py-2", pickingColumns(rated))
              : cn("gap-x-2 gap-y-2 py-3.5", COLUMNS),
            picking && !comparable && "opacity-50"
          )}
        >
          <span className={cn("min-w-0", !picking && "col-span-full wide:col-span-1")}>
            <span className="flex items-center gap-2">
              <span className={cn("truncate font-semibold group-hover:text-link", !picking && "text-[17px]")}>{title}</span>
              {top && !picking && (
                <Hint
                  text={reason}
                  className="shrink-0 animate-[fade-in_300ms] rounded-md bg-fg px-1.5 py-0.5 text-xs font-semibold text-bg"
                >
                  Top match
                </Hint>
              )}
              {!picking && <ChevronRight className="ml-auto size-5 shrink-0 text-muted wide:hidden" aria-hidden />}
            </span>
            {subtitle && !picking && <span className="block truncate text-sm">{subtitle}</span>}
            {reason && <span className="sr-only">{reason}</span>}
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
          </span>
          {(stats.graded > 0 || quality !== null) && (
            <>
              <Cell
                label="GPA"
                bare={picking}
                text={formatGpa(mean)}
                mark={few ? null : markBest(mean, best.mean, average.mean)}
                shaky={few}
              />
              {!picking && (
                <Cell
                  label="A's"
                  text={group.a === null ? "—" : formatPercent(group.a)}
                  mark={few ? null : markBest(group.a, best.a, average.a)}
                  shaky={few}
                />
              )}
              <Cell
                label="D/F/W"
                bare={picking}
                explain={first && !picking ? DFW : null}
                text={group.dfw === null ? "—" : formatPercent(group.dfw)}
                mark={few ? null : markBest(group.dfw, best.dfw, average.dfw, true)}
                shaky={few}
              />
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
