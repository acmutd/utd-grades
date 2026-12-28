import type { GradesDatabase } from "@utd-grades/db";
import { commonTitle, courseCode, isUpcoming } from "./courses";
import { measure } from "./explore";
import { groupSectionsByProfessor } from "./people";
import { aggregate } from "./stats";

/** The same course, with the professors who gave the most and the fewest A's. */
export interface Contrast {
  code: string;
  title: string;
  /** Share of letter grades that were an A. */
  most: number;
  least: number;
}

/** Fewer than this, and it says more about the students than about the professor. */
const ENOUGH_STUDENTS = 100;
const BIG_DIFFERENCE = 0.3;

/**
 * The biggest courses where the choice of professor matters a lot, at most one per subject. Only looks at who's teaching
 * next semester, when that's known. Takes a break after each course, so that the page keeps responding.
 */
export async function findContrasts(
  db: GradesDatabase,
  count: number,
  among: number,
  signal?: AbortSignal
): Promise<Contrast[]> {
  const contrasts: Contrast[] = [];
  const subjects = new Set<string>();
  for (const { subject, catalogNumber } of db.getBiggestCourses(among)) {
    if (subjects.has(subject)) continue;
    await new Promise((resolve) => setTimeout(resolve));
    if (signal?.aborted) break;
    const sections = db.getSectionsByCourse(subject, catalogNumber);
    const shares = [...groupSectionsByProfessor(sections).values()]
      .filter((own) => !db.upcomingSemester || own.some((s) => isUpcoming(s, db.upcomingSemester)))
      .filter((own) => aggregate(own).graded >= ENOUGH_STUDENTS)
      .map((own) => measure("a", own, new Set())!);
    const most = Math.max(...shares);
    const least = Math.min(...shares);
    if (shares.length < 2 || most - least < BIG_DIFFERENCE) continue;
    subjects.add(subject);
    contrasts.push({ code: courseCode(sections[0]!), title: commonTitle(sections) ?? "", most, least });
    if (contrasts.length === count) break;
  }
  return contrasts;
}
