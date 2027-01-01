import type { Grades, GradesDatabase, RMPInstructor, Semester } from "@utd-grades/db";
import { findRating, getProfessorSections, groupSectionsByProfessor, newestName } from "./people";
import { aggregate, compareRecency, semesterIndex, semesterLabel, type Stats } from "./stats";
import { groupBy } from "./groupBy";

export function courseCode(s: Pick<Grades, "subject" | "catalogNumber">): string {
  return `${s.subject} ${s.catalogNumber}`;
}

/** The title most of a course's sections use. Titles vary between semesters, and between special topics sections. */
export function commonTitle(sections: Grades[]): string | null {
  const counts = new Map<string, number>();
  for (const { courseName } of sections) {
    // "Differential Calculus  - Problem Section 0 Credit Hours" is the same course as "Differential Calculus"
    const title = courseName?.split(/\s+-\s+/)[0]?.trim();
    if (title) counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Codes of the courses that some of these classes are also listed as, the most common one first. */
export function sharedCourses(sections: Grades[]): string[] {
  const codes = sections.flatMap((s) => s.sharedWith.map((subject) => `${subject} ${s.catalogNumber}`));
  return [...groupBy(codes, (code) => code)].sort((a, b) => b[1].length - a[1].length).map(([code]) => code);
}

/**
 * A row on the results page: one professor of a course, or one course of a professor.
 */
export interface Group {
  key: string;
  title: string;
  subtitle: string | null;
  /** Whether it's on next semester's schedule. */
  upcoming: boolean;
  /** For a professor who's new to the course: how they graded in their other courses. */
  elsewhere: Stats | null;
  /** Sections with students, newest first. */
  sections: Grades[];
  stats: Stats;
  rating: RMPInstructor | null;
  /** Every section in the group, including ones without grades. */
  sectionIds: Set<number>;
}

export function isUpcoming(section: Grades, upcoming: Semester | null): boolean {
  return (
    upcoming !== null &&
    section.totalStudents === 0 &&
    semesterIndex(section.semester) === semesterIndex(upcoming)
  );
}

function makeGroup(
  key: string,
  all: Grades[],
  upcoming: Semester | null,
  details: Pick<Group, "title" | "subtitle" | "rating" | "elsewhere">
): Group {
  const sections = all.filter((s) => s.totalStudents > 0).sort(compareRecency);
  return {
    key,
    upcoming: all.some((s) => isUpcoming(s, upcoming)),
    sections,
    stats: aggregate(sections),
    sectionIds: new Set(all.map((s) => s.id)),
    ...details,
  };
}

/** The newest semester that any of them are from, and whether that's next semester. */
export interface Newest {
  semester: Semester;
  upcoming: boolean;
}

export function newestSemester(groups: Group[], upcoming: Semester | null): Newest | null {
  if (upcoming && groups.some((g) => g.upcoming)) return { semester: upcoming, upcoming: true };
  const [newest] = groups.flatMap((g) => g.sections.slice(0, 1)).sort(compareRecency);
  return newest ? { semester: newest.semester, upcoming: false } : null;
}

export function isFrom(group: Group, { semester, upcoming }: Newest): boolean {
  if (upcoming) return group.upcoming;
  return group.sections[0] !== undefined && semesterIndex(group.sections[0].semester) === semesterIndex(semester);
}

/** Puts whoever teaches in the newest semester first, and otherwise keeps the order. */
export function newestFirst<T extends Group>(groups: T[], newest: Newest | null): T[] {
  if (!newest) return groups;
  return groups.toSorted((a, b) => Number(isFrom(b, newest)) - Number(isFrom(a, newest)));
}

/**
 * What to write above a row, for lists with the newest semester first. Null if it's the same as for the row before, or
 * for all of them.
 */
export function newestHeading(groups: Group[], group: Group, before: Group | undefined, newest: Newest | null) {
  if (!newest) return null;
  const from = isFrom(group, newest);
  if (before && isFrom(before, newest) === from) return null;
  if (groups.every((g) => isFrom(g, newest) === from)) return null;
  if (!from) return "Everyone else";
  return `${newest.upcoming ? "Teaching" : "Taught"} ${semesterLabel(newest.semester)}`;
}

/** Semesters that have grades, newest first. */
export function pastSemesters(sections: Grades[]): string[] {
  const graded = sections.filter((s) => s.totalStudents > 0).sort(compareRecency);
  return [...new Set(graded.map((s) => semesterLabel(s.semester)))];
}

/** Only what was taught in one past semester. */
export function groupsOf(groups: Group[], semester: string): Group[] {
  return groups.flatMap((group) => {
    const sections = group.sections.filter((s) => semesterLabel(s.semester) === semester);
    if (sections.length === 0) return [];
    const sectionIds = new Set(sections.map((s) => s.id));
    return [{ ...group, upcoming: false, elsewhere: null, sections, sectionIds, stats: aggregate(sections) }];
  });
}

const hasContent = (group: Group) => group.sections.length > 0 || group.upcoming;

/** Groups one course's sections by who taught them. */
export function groupProfessors(db: GradesDatabase, sections: Grades[]): Group[] {
  return [...groupSectionsByProfessor(sections)]
    .map(([key, own]) => {
      const rating = findRating(db, own);
      const title = newestName(own);
      const isNew = own.every((s) => s.totalStudents === 0);
      const elsewhere = isNew ? aggregate(getProfessorSections(db, key, title)) : null;
      return makeGroup(key, own, db.upcomingSemester, {
        title,
        elsewhere: elsewhere && elsewhere.graded > 0 ? elsewhere : null,
        subtitle: null,
        rating,
      });
    })
    .filter(hasContent);
}

/** Groups one professor's sections by course. */
export function groupCourses(db: GradesDatabase, sections: Grades[]): Group[] {
  return [...groupBy(sections, courseCode)]
    .map(([code, own]) =>
      makeGroup(code, own, db.upcomingSemester, {
        title: code,
        subtitle: commonTitle(own),
        elsewhere: null,
        rating: null, // it's about the professor, not the course, so it's shown once for the page
      })
    )
    .filter(hasContent);
}
