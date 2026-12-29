import { cn } from "@/lib/cn";
import { FEW_STUDENTS, type Best, type RankedGroup } from "@/lib/rank";
import { formatCount, formatGpa, formatPercent, pluralize, semesterLabel } from "@/lib/stats";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId } from "react";
import { Checkbox } from "./ui/checkbox";
import { Pager, usePager } from "./ui/pager";
import { Explain } from "./ui/tooltip";

const SECTIONS_PER_PAGE = 6;

interface GroupRowProps {
  group: RankedGroup;
  best: Best;
  /** Shows a column for Rate My Professors. */
  rated: boolean;
  /** First in the ranking. */
  top: boolean;
  /** What to say about a row that has no grades yet. */
  emptyText: string;
  selected: boolean;
  selectedSectionId: number | undefined;
  compared: boolean;
  expanded: boolean;
  onSelect: () => void;
  onSelectSection: (id: number) => void;
  onCompare: (compare: boolean) => void;
  onExpand: () => void;
}

const COLUMNS = "grid-cols-4 wide:grid-cols-[minmax(0,1fr)_repeat(4,50px)]";

/** Names the columns, where there's room to have them. On phones, each number has its name next to it. */
export function GroupHeader({ rated }: { rated: boolean }) {
  return (
    <div className="hidden grid-cols-[44px_minmax(0,1fr)_44px] pb-1.5 text-sm text-muted wide:grid">
      <div className={cn("col-start-2 grid gap-x-2 text-center", COLUMNS)}>
        <span />
        <Explain text="Average GPA of students who got a letter grade.">GPA</Explain>
        <Explain text="A+, A or A-, out of everyone who got a letter grade.">A&apos;s</Explain>
        <Explain text="Got a D or F, or withdrew.">D/F/W</Explain>
        {rated && <Explain text="Quality out of 5 on Rate My Professors.">RMP</Explain>}
      </div>
    </div>
  );
}

interface CellProps {
  label: string;
  value: number | null;
  text: string;
  best: number | null;
  /** Dims numbers that only a few students are behind. */
  shaky?: boolean;
}

function Cell({ label, value, text, best, shaky = false }: CellProps) {
  const isBest = value !== null && value === best;
  return (
    <span className="flex flex-col-reverse items-start wide:items-center">
      <span className="text-xs text-muted wide:sr-only">{label} </span>
      <span
        className={cn(
          "rounded-md font-semibold tabular-nums wide:text-[17px]",
          shaky && "font-normal text-muted",
          isBest && "bg-[#6bd40f] px-1.5 text-[#111]"
        )}
      >
        {text}
        {isBest && <span className="sr-only"> (best)</span>}
      </span>
    </span>
  );
}

export function GroupRow({
  group,
  best,
  rated,
  top,
  emptyText,
  selected,
  selectedSectionId,
  compared,
  expanded,
  onSelect,
  onSelectSection,
  onCompare,
  onExpand,
}: GroupRowProps) {
  const sectionsId = useId();
  const { title, subtitle, sections, stats, rating } = group;
  const { visible, pager } = usePager(sections, SECTIONS_PER_PAGE, (s) => s.id, selectedSectionId);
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

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn("border-t border-line transition-colors", (selected || compared) && "bg-card")}
    >
      <div className="grid grid-cols-[38px_minmax(0,1fr)_38px] items-center wide:grid-cols-[44px_minmax(0,1fr)_44px]">
        {stats.graded > 0 ? (
          <Checkbox
            className="w-full"
            aria-label={`Compare ${title}`}
            checked={compared}
            onCheckedChange={(checked) => onCompare(checked === true)}
          />
        ) : (
          <span />
        )}
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className={cn("group grid gap-x-2 gap-y-2 py-3 text-left wide:items-center", COLUMNS)}
        >
          <span className="col-span-full min-w-0 wide:col-span-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-semibold group-hover:text-link wide:text-[17px]">{title}</span>
              {top && (
                <span className="shrink-0 rounded-md bg-fg px-1.5 py-0.5 text-xs font-semibold text-bg">
                  Top match
                </span>
              )}
            </span>
            {subtitle && <span className="block truncate text-sm">{subtitle}</span>}
            <span className="block text-sm text-muted">{fact}</span>
          </span>
          {(stats.graded > 0 || quality !== null) && (
            <>
              <Cell label="GPA" value={mean} text={formatGpa(mean)} best={best.mean} shaky={few} />
              <Cell
                label="A's"
                value={group.a}
                text={group.a === null ? "—" : formatPercent(group.a)}
                best={best.a}
                shaky={few}
              />
              <Cell
                label="D/F/W"
                value={group.dfw}
                text={group.dfw === null ? "—" : formatPercent(group.dfw)}
                best={best.dfw}
                shaky={few}
              />
              {rated && (
                <Cell label="RMP" value={quality} text={quality?.toFixed(1) ?? "—"} best={best.rating} />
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
            className="grid h-11 place-items-center rounded-lg"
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
            className="overflow-hidden"
          >
            <div className="px-[38px] pb-3 wide:px-11">
              <ul>
                {visible.map((section) => (
                  <li key={section.id} className="border-t border-line">
                    <button
                      type="button"
                      aria-pressed={section.id === selectedSectionId}
                      onClick={() => onSelectSection(section.id)}
                      className={cn(
                        "grid min-h-11 w-full grid-cols-[minmax(0,1fr)_34px_38px_24px] items-center gap-2 text-left text-[15px] hover:text-link wide:grid-cols-[minmax(0,1fr)_60px_52px_34px] wide:gap-3.5",
                        section.id === selectedSectionId && "font-semibold text-link"
                      )}
                    >
                      <span>
                        {semesterLabel(section.semester)} · {section.section}
                      </span>
                      <span className="text-muted tabular-nums">{formatCount(section.totalStudents)}</span>
                      <span className="tabular-nums">{formatGpa(section.stats.mean)}</span>
                      <span>{section.stats.median ?? "—"}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pager {...pager} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
