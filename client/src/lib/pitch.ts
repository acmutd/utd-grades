import type { GradesDatabase } from "@utd-grades/db";
import { sortByBest } from "./compare";
import { commonTitle, groupProfessors, isUpcoming } from "./courses";
import { gradeBars, measure } from "./grades";
import { groupSectionsByProfessor } from "./people";
import { DEFAULT_PRIORITIES, rankGroups } from "./rank";
import { getRecap, type Recap } from "./recap";
import { aggregate, semesterIndex, type Stats } from "./stats";

/** Shown before the data has loaded, so they're written out here. The tests check that they're still true. */
export const TOTALS = { grades: 2_100_000, courses: 3_700, professors: 3_400, since: 2017 };

/** The class shown as an example. A class, so that no professor is singled out. */
const EXAMPLE = { subject: "PSY", catalogNumber: "2301" };

/** Large classes from different majors, to switch between. */
const TO_TRY = ["CS 1337", "GOVT 2306", "MATH 2413", "PHYS 2325"];
export const TO_TRY_SHOWN = TO_TRY.length;

/** Classes from different majors with several professors to compare. */
const TO_COMPARE = ["CS 1337", "MKT 3300", "MATH 2413", "COMM 1311"];
export const TO_COMPARE_SHOWN = TO_COMPARE.length;
const PROFESSORS_COMPARED = { least: 3, most: 4, grades: 100 };

export const POPULAR_SHOWN = 4;
/** How many of the biggest courses to go through to find ones that are taught next semester. */
const POPULAR_SEARCHED = 30;

export interface Example {
  code: string;
  title: string | null;
  stats: Stats;
  /** Share of letter grades that were an A. */
  a: number | null;
}

export interface PopularClass {
  code: string;
  title: string | null;
  /** Over all semesters. */
  students: number;
  professors: number;
}

export interface OutOf100 {
  code: string;
  title: string | null;
  /** How many students the numbers are from. */
  graded: number;
  letters: { letter: string; fill: string; count: number }[];
}

/** A class with different professors. They aren't named, so that no one is singled out. */
export interface SameClass {
  code: string;
  title: string | null;
  /** Whether all of them teach it next semester. */
  upcoming: boolean;
  /** In the same order as when comparing them, so that they have the same colors there. */
  professors: { key: string; mean: number | null; shares: { letter: string; share: number }[] }[];
  /** How many times more common an A is with one than with another, at most. */
  timesA: number;
}

export interface Pitch {
  example: Example | null;
  popular: PopularClass[];
  sameClass: SameClass[];
  outOf100: OutOf100[];
  recap: Recap | null;
}

/** The real data on the landing page. */
export function getPitch(db: GradesDatabase): Pitch {
  return {
    example: getExample(db),
    popular: getPopular(db),
    sameClass: TO_COMPARE.flatMap((code) => getSameClass(db, code) ?? []),
    outOf100: TO_TRY.flatMap((code) => getOutOf100(db, code) ?? []),
    recap: getRecap(db),
  };
}

function getExample(db: GradesDatabase): Example | null {
  const { subject, catalogNumber } = EXAMPLE;
  const sections = db.getSectionsByCourse(subject, catalogNumber);
  if (sections.length === 0) return null;
  return {
    code: `${subject} ${catalogNumber}`,
    title: commonTitle(sections),
    stats: aggregate(sections),
    a: measure("a", sections, new Set()),
  };
}

/** The courses with the most students that are taught next semester. */
function getPopular(db: GradesDatabase): PopularClass[] {
  const popular: PopularClass[] = [];
  for (const { subject, catalogNumber, totalStudents } of db.getBiggestCourses(POPULAR_SEARCHED)) {
    const sections = db.getSectionsByCourse(subject, catalogNumber);
    const professors = [...groupSectionsByProfessor(sections).values()].filter(
      (own) => !db.upcomingSemester || own.some((s) => isUpcoming(s, db.upcomingSemester))
    ).length;
    if (professors > 0) {
      const code = `${subject} ${catalogNumber}`;
      popular.push({ code, title: commonTitle(sections), students: totalStudents, professors });
    }
    if (popular.length === POPULAR_SHOWN) break;
  }
  return popular;
}

/** The ones with the most grades, out of who teaches it next semester if that's enough of them. */
function getSameClass(db: GradesDatabase, code: string): SameClass | null {
  const [subject, catalogNumber] = code.split(" ") as [string, string];
  const sections = db.getSectionsByCourse(subject, catalogNumber);
  const missing = new Set(db.getSemestersWithoutWithdrawals().map(semesterIndex));
  const solid = rankGroups(groupProfessors(db, sections), new Set(DEFAULT_PRIORITIES), missing)
    .filter((g) => g.stats.graded >= PROFESSORS_COMPARED.grades)
    .sort((a, b) => b.stats.graded - a.stats.graded);
  const next = solid.filter((g) => g.upcoming);
  const upcoming = next.length >= PROFESSORS_COMPARED.least;
  const chosen = (upcoming ? next : solid).slice(0, PROFESSORS_COMPARED.most);
  if (chosen.length < PROFESSORS_COMPARED.least) return null;
  const shareOfA = chosen.map((g) => g.a ?? 0);
  return {
    code,
    title: commonTitle(sections),
    upcoming,
    professors: sortByBest(chosen, "professors").map(({ key, stats }) => ({
      key,
      mean: stats.mean,
      shares: gradeBars(stats, { whole: true, running: false, others: false }).map((bar) => ({
        letter: bar.key,
        share: bar.share,
      })),
    })),
    timesA: Math.max(...shareOfA) / Math.max(0.01, Math.min(...shareOfA)),
  };
}

/** What 100 students would have got, rounded so that it adds up to 100. */
function getOutOf100(db: GradesDatabase, code: string): OutOf100 | null {
  const [subject, catalogNumber] = code.split(" ") as [string, string];
  const sections = db.getSectionsByCourse(subject, catalogNumber);
  const stats = aggregate(sections);
  if (stats.graded === 0) return null;
  const letters = gradeBars(stats, { whole: true, running: false, others: false }).map(
    ({ key, fill, share }) => ({ letter: key, fill, exact: share * 100, count: Math.floor(share * 100) })
  );
  const missing = 100 - letters.reduce((sum, l) => sum + l.count, 0);
  [...letters]
    .sort((x, y) => y.exact - y.count - (x.exact - x.count))
    .slice(0, missing)
    .forEach((l) => l.count++);
  return {
    code,
    title: commonTitle(sections),
    graded: stats.graded,
    letters: letters.map(({ letter, fill, count }) => ({ letter, fill, count })),
  };
}
