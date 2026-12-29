import type { GradesDatabase } from "@utd-grades/db";
import { commonTitle, isUpcoming } from "./courses";
import { gradeBars, measure } from "./grades";
import { groupSectionsByProfessor } from "./people";
import { getRecap, type Recap } from "./recap";
import { aggregate, type Stats } from "./stats";

/** Shown before the data has loaded, so they're written out here. The tests check that they're still true. */
export const TOTALS = { grades: 2_100_000, courses: 3_700, professors: 3_400, since: 2017 };

/** The class shown as an example. A class, so that no professor is singled out. */
const EXAMPLE = { subject: "PSY", catalogNumber: "2301" };

/** Large classes from different majors, to switch between. */
const TO_TRY = ["CS 1337", "GOVT 2306", "MATH 2413", "PHYS 2325"];
export const TO_TRY_SHOWN = TO_TRY.length;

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

export interface Pitch {
  example: Example | null;
  popular: PopularClass[];
  outOf100: OutOf100[];
  recap: Recap | null;
}

/** The real data on the landing page. */
export function getPitch(db: GradesDatabase): Pitch {
  return {
    example: getExample(db),
    popular: getPopular(db),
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
