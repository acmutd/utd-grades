import { cn } from "@/lib/cn";
import { formatCount, formatGpa, semesterLabel } from "@/lib/stats";
import type { Grades } from "@utd-grades/db";
import { Pager, usePager } from "./ui/pager";

const PER_PAGE = 6;

const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_54px_38px_46px] gap-2 wide:grid-cols-[minmax(0,1fr)_60px_44px_48px] wide:gap-3.5";

interface SectionRowsProps {
  sections: Grades[];
  selectedId?: number | undefined;
  onSelect: (id: number) => void;
}

/** The sections of one professor or course: when, how many students, mean and median. */
export function SectionRows({ sections, selectedId, onSelect }: SectionRowsProps) {
  const { visible, pager } = usePager(sections, PER_PAGE, (s) => s.id, selectedId, null);
  return (
    <>
      {/* Named again in each row for screen readers. */}
      <div aria-hidden className={cn(COLUMNS, "pt-1 pb-1.5 text-sm text-muted")}>
        <span>Section</span>
        <span>Students</span>
        <span>GPA</span>
        <span>Median</span>
      </div>
      <ul>
        {visible.map((section) => (
          <li key={section.id} className="border-t border-line">
            <button
              type="button"
              aria-pressed={section.id === selectedId}
              onClick={() => onSelect(section.id)}
              className={cn(
                COLUMNS,
                "min-h-12 w-full items-center text-left text-[15px] hover:text-link wide:min-h-11",
                section.id === selectedId && "font-semibold text-link"
              )}
            >
              <span>
                {semesterLabel(section.semester)} · {section.section}
              </span>
              <span className="text-muted tabular-nums">
                {formatCount(section.totalStudents)}
                <span className="sr-only"> students</span>
              </span>
              <span className="tabular-nums">
                <span className="sr-only">Mean GPA </span>
                {formatGpa(section.stats.mean)}
              </span>
              <span>
                <span className="sr-only">Median </span>
                {section.stats.median ?? "—"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Pager {...pager} />
    </>
  );
}
