import { cn } from "@/lib/cn";
import { formatCount, formatGpa, semesterLabel } from "@/lib/stats";
import type { Grades } from "@utd-grades/db";
import { Pager, usePager } from "./ui/pager";

const PER_PAGE = 6;

interface SectionRowsProps {
  sections: Grades[];
  selectedId?: number | undefined;
  onSelect: (id: number) => void;
}

/** The sections of one professor or course: when, how many students, mean and median. */
export function SectionRows({ sections, selectedId, onSelect }: SectionRowsProps) {
  const { visible, pager } = usePager(sections, PER_PAGE, (s) => s.id, selectedId);
  return (
    <>
      <ul>
        {visible.map((section) => (
          <li key={section.id} className="border-t border-line">
            <button
              type="button"
              aria-pressed={section.id === selectedId}
              onClick={() => onSelect(section.id)}
              className={cn(
                "grid min-h-12 w-full grid-cols-[minmax(0,1fr)_34px_38px_24px] items-center gap-2 text-left text-[15px] hover:text-link wide:min-h-11 wide:grid-cols-[minmax(0,1fr)_60px_52px_34px] wide:gap-3.5",
                section.id === selectedId && "font-semibold text-link"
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
    </>
  );
}
