import { GPA_POINTS, LETTER_GRADES, SEASONS } from "@utd-grades/db";
import type { GradeCounts, Grades, LetterGrade, Season, Semester } from "@utd-grades/db";
import { groupBy } from "./groupBy";

export const GRADE_COLORS: Record<LetterGrade, string> = {
  "A+": "#2db33f",
  "A": "#30c737",
  "A-": "#6bd40f",
  "B+": "#93d10d",
  "B": "#cdf04f",
  "B-": "#ffe14d",
  "C+": "#ffd036",
  "C": "#ffad33",
  "C-": "#ff8a4d",
  "D+": "#ff704d",
  "D": "#f4554f",
  "D-": "#e63b4a",
  "F": "#d80a37",
};

/** Outcomes that carry no grade points, so they're left out of the mean, median and charts. */
const OTHER_OUTCOMES = [
  ["w", "withdrew"],
  ["p", "passed"],
  ["cr", "got credit"],
  ["nc", "got no credit"],
  ["i", "incomplete"],
  ["nf", "failed for not attending"],
] as const;

export interface Stats {
  /** Students per letter grade, in LETTER_GRADES order. */
  counts: number[];
  /** Students who got a letter grade. */
  graded: number;
  /** All students, including those without a letter grade. */
  students: number;
  withdrew: number;
  other: { label: string; count: number }[];
  mean: number | null;
  median: LetterGrade | null;
}

function letterCounts(s: GradeCounts): number[] {
  return [
    s.aPlus, s.a, s.aMinus, s.bPlus, s.b, s.bMinus, s.cPlus, s.c, s.cMinus, s.dPlus, s.d, s.dMinus, s.f,
  ];
}

/** Combined stats across sections, using the same conventions as the per-section stats in @utd-grades/db. */
export function aggregate(sections: GradeCounts[]): Stats {
  const counts = LETTER_GRADES.map(() => 0);
  const other = OTHER_OUTCOMES.map(([, label]) => ({ label, count: 0 }));
  let students = 0;

  for (const section of sections) {
    letterCounts(section).forEach((count, i) => (counts[i]! += count));
    OTHER_OUTCOMES.forEach(([key], i) => (other[i]!.count += section[key]));
    students += section.totalStudents;
  }

  const graded = counts.reduce((sum, count) => sum + count, 0);
  const points = counts.reduce((sum, count, i) => sum + count * GPA_POINTS[LETTER_GRADES[i]!], 0);

  return {
    counts,
    graded,
    students,
    withdrew: other[0]!.count,
    other: other.filter((o) => o.count > 0),
    mean: graded === 0 ? null : points / graded,
    median: medianGrade(counts, graded),
  };
}

// Lower median: walk from F up to A+ until half the graded students are covered.
function medianGrade(counts: number[], graded: number): LetterGrade | null {
  if (graded === 0) return null;
  const target = Math.ceil(graded / 2);
  let covered = 0;
  for (let i = counts.length - 1; i >= 0; i--) {
    covered += counts[i]!;
    if (covered >= target) return LETTER_GRADES[i]!;
  }
  return null; // unreachable
}

export interface GradeShare {
  grade: LetterGrade;
  count: number;
  /** Fraction of the students who got a letter grade. */
  share: number;
  fill: string;
}

export function gradeShares(stats: Stats): GradeShare[] {
  return LETTER_GRADES.map((grade, i) => ({
    grade,
    count: stats.counts[i]!,
    share: stats.graded === 0 ? 0 : stats.counts[i]! / stats.graded,
    fill: GRADE_COLORS[grade],
  }));
}

export function semesterLabel(semester: Semester): string {
  return `${semester.season} ${semester.year}`;
}

/** Position on a timeline with three evenly spaced semesters a year. */
export function semesterIndex({ season, year }: Semester): number {
  return year * 3 + SEASONS[season];
}

const SEASON_NAMES = Object.keys(SEASONS) as Season[];

export function semesterFromIndex(index: number): Semester {
  return { season: SEASON_NAMES[index % 3]!, year: Math.floor(index / 3) };
}

export interface TrendPoint {
  /** semesterIndex() of the semester. */
  semester: number;
  mean: number;
  students: number;
}

/** Mean GPA per semester, oldest first. */
export function meanBySemester(sections: Grades[]): TrendPoint[] {
  return [...groupBy(sections, (s) => semesterIndex(s.semester))]
    .map(([semester, group]) => ({ semester, stats: aggregate(group) }))
    .filter(({ stats }) => stats.mean !== null)
    .map(({ semester, stats }) => ({ semester, mean: stats.mean!, students: stats.graded }))
    .sort((a, b) => a.semester - b.semester);
}

/** The middle section's number of students. */
export function typicalClassSize(sections: Grades[]): number | null {
  const sizes = sections.map((s) => s.totalStudents).sort((a, b) => a - b);
  return sizes[Math.floor(sizes.length / 2)] ?? null;
}

/** Newest first, then by section number. */
export function compareRecency(a: Grades, b: Grades): number {
  return (
    semesterIndex(b.semester) - semesterIndex(a.semester) || a.section.localeCompare(b.section)
  );
}

const integer = new Intl.NumberFormat("en-US");

export const formatCount = (n: number) => integer.format(n);
export const formatGpa = (mean: number | null) => (mean === null ? "—" : mean.toFixed(2));

export function formatPercent(fraction: number): string {
  if (fraction > 0 && fraction < 0.01) return "<1%";
  return `${Math.round(fraction * 100)}%`;
}

export function pluralize(count: number, noun: string): string {
  return `${formatCount(count)} ${noun}${count === 1 ? "" : "s"}`;
}
