import { LETTER_GRADES, type Grades } from "@utd-grades/db";
import { aggregate, GRADE_COLORS, semesterIndex, type Stats } from "./stats";

/** Whole letters, with where they start and end in LETTER_GRADES. */
const LETTERS = [
  { key: "A", from: 0, to: 3, fill: "#30c737" },
  { key: "B", from: 3, to: 6, fill: "#cdf04f" },
  { key: "C", from: 6, to: 9, fill: "#ffad33" },
  { key: "D", from: 9, to: 12, fill: "#ff704d" },
  { key: "F", from: 12, to: 13, fill: "#d80a37" },
] as const;

const sum = (counts: number[], from: number, to: number) =>
  counts.slice(from, to).reduce((total, count) => total + count, 0);

export interface GradeBar {
  key: string;
  count: number;
  share: number;
  fill: string;
}

export interface BarOptions {
  /** A, B, C instead of A+, A, A-. */
  whole: boolean;
  /** Each bar also counts every better grade. */
  running: boolean;
  /** Adds withdrawals, pass/fail and so on. Shares are then out of all students, not just those with a letter. */
  others: boolean;
}

const OTHER_LABELS: Record<string, string> = {
  withdrew: "W",
  passed: "P",
  "got credit": "CR",
  "got no credit": "NC",
  incomplete: "I",
  "failed for not attending": "NF",
};

export function gradeBars(stats: Stats, { whole, running, others }: BarOptions): GradeBar[] {
  const letters: { key: string; count: number; fill: string }[] = whole
    ? LETTERS.map(({ key, from, to, fill }) => ({ key, fill, count: sum(stats.counts, from, to) }))
    : LETTER_GRADES.map((key, i) => ({ key, fill: GRADE_COLORS[key], count: stats.counts[i]! }));
  if (running) {
    let total = 0;
    letters.forEach((bar) => (bar.count = total += bar.count));
  }
  const extra =
    others && !running
      ? stats.other.map(({ label, count }) => ({ key: OTHER_LABELS[label]!, count, fill: "#8c8c8c" }))
      : [];
  const base = stats.graded + extra.reduce((total, bar) => total + bar.count, 0);
  return [...letters, ...extra].map((bar) => ({ ...bar, share: base ? bar.count / base : 0 }));
}

/** What a bar is, like "B or better" when they add up. */
export const barName = (key: string, { running }: Pick<BarOptions, "running">) =>
  running && key !== "F" && key !== "A+" ? `${key} or better` : key;

/**
 * Gives everyone the same bars, in the same order. Not everyone has withdrawals, pass/fail and so on, and the average
 * only has them if someone does.
 */
export function alignBars(all: GradeBar[][], average: GradeBar[][] = []): GradeBar[][] {
  const others = Object.values(OTHER_LABELS);
  const extra = others.flatMap((key) => {
    const bar = all.flat().find((b) => b.key === key);
    return bar ? [{ ...bar, count: 0, share: 0 }] : [];
  });
  return [...all, ...average].map((bars) => [
    ...bars.filter(({ key }) => !others.includes(key)),
    ...extra.map((empty) => bars.find(({ key }) => key === empty.key) ?? empty),
  ]);
}

/** semesterIndex() of the semesters with no withdrawals on record. */
export type Missing = ReadonlySet<number>;

/** The share of letter grades that were an A. Null when there were none. */
export const shareOfAs = (stats: Stats): number | null =>
  stats.graded ? sum(stats.counts, 0, 3) / stats.graded : null;

/** The share who got an A, or who got a D or F or withdrew. Null when there's nothing to base it on. */
export function measure(metric: "a" | "dfw", sections: Grades[], missing: Missing): number | null {
  if (metric === "a") return shareOfAs(aggregate(sections));
  const stats = aggregate(sections.filter((s) => !missing.has(semesterIndex(s.semester))));
  const total = stats.graded + stats.withdrew;
  return stats.graded ? (sum(stats.counts, 9, 13) + stats.withdrew) / total : null;
}
