import { LETTER_GRADES, type Grades } from "@utd-grades/db";
import type { Group } from "./courses";
import { groupBy } from "./groupBy";
import {
  aggregate,
  formatCount,
  formatGpa,
  formatPercent,
  GRADE_COLORS,
  semesterFromIndex,
  semesterIndex,
  semesterLabel,
  type Stats,
} from "./stats";

/** Whole letters, with where they start and end in LETTER_GRADES. */
export const LETTERS = [
  { key: "A", from: 0, to: 3, fill: "#30c737" },
  { key: "B", from: 3, to: 6, fill: "#cdf04f" },
  { key: "C", from: 6, to: 9, fill: "#ffad33" },
  { key: "D", from: 9, to: 12, fill: "#ff704d" },
  { key: "F", from: 12, to: 13, fill: "#d80a37" },
] as const;
export type Letter = (typeof LETTERS)[number]["key"];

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

/** The share of letter grades that each letter makes up. */
export function letterShares(sections: Grades[]): Record<Letter, number> {
  const bars = gradeBars(aggregate(sections), { whole: true, running: false, others: false });
  return Object.fromEntries(bars.map((bar) => [bar.key, bar.share])) as Record<Letter, number>;
}

/** semesterIndex() of the semesters with no withdrawals on record. */
export type Missing = ReadonlySet<number>;

export type MetricKey = "gpa" | "a" | "dfw" | "w" | "students" | "size";

interface Metric {
  label: string;
  format: (value: number) => string;
  /** The top of the scale, if it has one. */
  max?: number;
}

export const METRICS: Record<MetricKey, Metric> = {
  gpa: { label: "Mean GPA", format: formatGpa, max: 4 },
  a: { label: "Got an A", format: formatPercent, max: 1 },
  dfw: { label: "D, F or withdrew", format: formatPercent, max: 1 },
  w: { label: "Withdrew", format: formatPercent, max: 1 },
  students: { label: "Students", format: formatCount },
  size: { label: "Class size", format: (value) => formatCount(Math.round(value)) },
};

/** Null when there's nothing to base it on. */
export function measure(metric: MetricKey, sections: Grades[], missing: Missing): number | null {
  if (sections.length === 0) return null;
  if (metric === "w" || metric === "dfw") {
    const stats = aggregate(sections.filter((s) => !missing.has(semesterIndex(s.semester))));
    // The withdrawal rate is out of everyone, like in the page header.
    if (metric === "w") return stats.students ? stats.withdrew / stats.students : null;
    const total = stats.graded + stats.withdrew;
    return stats.graded ? (sum(stats.counts, 9, 13) + stats.withdrew) / total : null;
  }
  const stats = aggregate(sections);
  if (metric === "gpa") return stats.mean;
  if (metric === "a") return stats.graded ? sum(stats.counts, 0, 3) / stats.graded : null;
  return metric === "students" ? stats.students : stats.students / sections.length;
}

/** Round gridlines for a scale of shares from 0. */
export function shareTicks(top: number): number[] {
  const step = top > 0.8 ? 0.25 : top > 0.4 ? 0.2 : top > 0.2 ? 0.1 : 0.05;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) => Number((i * step).toFixed(2)));
}

export type PeriodKind = "year" | "semester";

export interface Period {
  index: number;
  label: string;
  sections: Grades[];
}

const twoDigits = (year: number) => String(year % 100).padStart(2, "0");

/** The school year a semester is in, by the year it starts: Fall 2024 to Summer 2025 is 2024. */
export const schoolYear = (s: Grades) => (s.semester.season === "Fall" ? s.semester.year : s.semester.year - 1);

/** Sections by semester or school year, oldest first. */
export function periods(sections: Grades[], kind: PeriodKind): Period[] {
  const getIndex = kind === "year" ? schoolYear : (s: Grades) => semesterIndex(s.semester);
  return [...groupBy(sections, getIndex)]
    .map(([index, own]) => ({
      index,
      label: kind === "year" ? `${index}–${twoDigits(index + 1)}` : semesterLabel(semesterFromIndex(index)),
      sections: own,
    }))
    .sort((a, b) => a.index - b.index);
}

export type SplitKey = "group" | "season" | "size";

const SIZES = [
  { label: "Under 25", max: 25 },
  { label: "25 to 49", max: 50 },
  { label: "50 to 99", max: 100 },
  { label: "100 or more", max: Infinity },
];

export interface Slice {
  key: string;
  label: string;
  sections: Grades[];
}

/** Sections split up by professor (or course), season or class size. Leaves out empty slices. */
export function split(groups: Group[], by: SplitKey): Slice[] {
  if (by === "group") {
    return groups
      .filter((g) => g.stats.graded > 0)
      .map((g) => ({ key: g.key, label: g.title, sections: g.sections }));
  }
  const sections = groups.flatMap((g) => g.sections);
  const slices =
    by === "season"
      ? (["Fall", "Spring", "Summer"] as const).map((season) => ({
          label: season,
          sections: sections.filter((s) => s.semester.season === season),
        }))
      : SIZES.map(({ label, max }, i) => ({
          label,
          sections: sections.filter(
            (s) => s.totalStudents < max && s.totalStudents >= (SIZES[i - 1]?.max ?? 0)
          ),
        }));
  return slices
    .filter((slice) => aggregate(slice.sections).graded > 0)
    .map((slice) => ({ key: slice.label, ...slice }));
}

/** The color of the letter grade closest to a GPA, with a text color that's readable on it. */
export function gpaColor(gpa: number): { background: string; color: string } {
  const steps = [3.85, 3.5, 3.15, 2.85, 2.5, 2.15, 1.85, 1.5, 1.15, 0.85, 0.5];
  const grades = LETTER_GRADES.slice(1);
  const found = steps.findIndex((step) => gpa >= step);
  const grade = found === -1 ? "F" : grades[found]!;
  return { background: GRADE_COLORS[grade], color: grade === "F" ? "#fff" : "#111" };
}
