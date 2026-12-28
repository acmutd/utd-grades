import { cn } from "@/lib/cn";
import { instructorName } from "@/lib/people";
import type { SectionRow } from "@/lib/resultsQuery";
import { aggregate, formatGpa, pluralize, semesterLabel } from "@/lib/stats";
import { motion } from "motion/react";
import { MiniBars } from "./charts/MiniBars";
import { Pager, usePager } from "./ui/pager";

const PER_PAGE = 10;

interface SectionsListProps {
  rows: SectionRow[];
  selectedId: number | undefined;
  /** What tells the sections apart, besides the semester: who taught them, or which course they're of. */
  describeBy: "professor" | "course";
  onSelect: (id: number) => void;
}

/** Every section, one by one. */
export function SectionsList({ rows, selectedId, describeBy, onSelect }: SectionsListProps) {
  const { visible, pager } = usePager(rows, PER_PAGE, (row) => row.section.id, selectedId);

  return (
    <>
      <ul className="border-b border-line">
        {visible.map(({ section }) => (
          <motion.li
            key={section.id}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn("border-t border-line transition-colors", section.id === selectedId && "bg-card")}
          >
            <button
              type="button"
              aria-pressed={section.id === selectedId}
              onClick={() => onSelect(section.id)}
              className="group grid w-full grid-cols-[minmax(0,1fr)_44px_38px_24px] items-center gap-2 px-2 py-3 text-left wide:grid-cols-[minmax(0,1fr)_78px_52px_34px] wide:gap-3.5 wide:px-3"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold group-hover:text-link wide:text-[17px]">
                  {describeBy === "professor"
                    ? instructorName(section)
                    : `${section.subject} ${section.catalogNumber}`}
                </span>
                <span className="block text-sm text-muted">
                  {semesterLabel(section.semester)} · {section.section} ·{" "}
                  {pluralize(section.totalStudents, "student")}
                </span>
              </span>
              <MiniBars stats={aggregate([section])} />
              <span className="text-[15px] font-semibold tabular-nums wide:text-[17px]">
                <span className="sr-only">Mean GPA </span>
                {formatGpa(section.stats.mean)}
              </span>
              <span className="text-[15px] font-semibold wide:text-[17px]">
                <span className="sr-only">Median </span>
                {section.stats.median ?? "—"}
              </span>
            </button>
          </motion.li>
        ))}
      </ul>
      <Pager {...pager} />
    </>
  );
}
