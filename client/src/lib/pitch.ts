import type { GradesDatabase } from "@utd-grades/db";
import { commonTitle, isUpcoming } from "./courses";
import { measure } from "./explore";
import { groupSectionsByProfessor } from "./people";
import { aggregate, type Stats } from "./stats";

/** Shown before the data has loaded, so they're written out here. The tests check that they're still true. */
export const TOTALS = { grades: 2_100_000, courses: 3_700, professors: 3_400, since: 2017 };

/** The class shown as an example. A class, so that no professor is singled out. */
const EXAMPLE = { subject: "CS", catalogNumber: "1337" };

/** Large classes from different majors. The first few that are taught next semester are shown. */
const POPULAR = ["ITSS 3300", "MKT 3300", "PHYS 2325", "MATH 2414", "CS 3345", "PSY 2301"];
export const POPULAR_SHOWN = 4;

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
  professors: number;
}

/** How many letter grades were an A, in one fall semester. */
export interface YearShare {
  year: number;
  a: number;
}

export interface Pitch {
  example: Example | null;
  popular: PopularClass[];
  years: YearShare[];
}

/** The real data on the landing page. */
export function getPitch(db: GradesDatabase): Pitch {
  return { example: getExample(db), popular: getPopular(db), years: getYears(db) };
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

function getPopular(db: GradesDatabase): PopularClass[] {
  const popular: PopularClass[] = [];
  for (const code of POPULAR) {
    const [subject, catalogNumber] = code.split(" ") as [string, string];
    const sections = db.getSectionsByCourse(subject, catalogNumber);
    const professors = [...groupSectionsByProfessor(sections).values()].filter(
      (own) => !db.upcomingSemester || own.some((s) => isUpcoming(s, db.upcomingSemester))
    ).length;
    if (professors > 0) popular.push({ code, title: commonTitle(sections), professors });
    if (popular.length === POPULAR_SHOWN) break;
  }
  return popular;
}

/** Only falls, since the seasons differ from each other. */
function getYears(db: GradesDatabase): YearShare[] {
  return db
    .getSemesterTotals()
    .filter(({ semester }) => semester.season === "Fall")
    .map((totals) => ({ year: totals.semester.year, stats: aggregate([totals]) }))
    .filter(({ stats }) => stats.graded > 0)
    .map(({ year, stats }) => ({
      year,
      a: (stats.counts[0]! + stats.counts[1]! + stats.counts[2]!) / stats.graded,
    }))
    .sort((x, y) => x.year - y.year);
}
