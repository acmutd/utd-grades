import { Explain } from "./ui/tooltip";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";
import { formatCount, formatGpa, type Stats } from "@/lib/stats";

export interface StatItem {
  label: string;
  value: ReactNode;
  /** What to compare it with. */
  note?: string | undefined;
  explain?: string;
}

export function StatRow({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <dl className={cn("flex flex-wrap items-start gap-x-6 gap-y-3 wide:gap-x-8.5", className)}>
      {items.map(({ label, value, note, explain }) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-muted">
            {explain ? <Explain text={explain}>{label}</Explain> : label}
            {note && <span className="block text-xs">{note}</span>}
          </dt>
          <dd className="text-[22px] leading-tight font-bold tabular-nums wide:text-[27px]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function statItems(stats: Stats): StatItem[] {
  return [
    { label: "Mean GPA", value: formatGpa(stats.mean), explain: "Average GPA of students who got a letter grade." },
    { label: "Median", value: stats.median ?? "—", explain: "Middle grade of students who got a letter grade." },
    { label: "Students", value: formatCount(stats.students), explain: "Everyone in the class, including those who withdrew, took it pass/fail or didn't finish." },
    {
      label: "Withdrew",
      explain: "Students who dropped the class and got a W.",
      value: stats.students ? `${((stats.withdrew / stats.students) * 100).toFixed(1)}%` : "—",
    },
  ];
}
