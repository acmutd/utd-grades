import { tokenizeSearch, type Grades, type GradesDatabase } from "@utd-grades/db";
import { isCoreSearch } from "./core";
import { courseCode } from "./courses";
import {
  getProfessorSections,
  groupSectionsByProfessor,
  instructorName,
  newestName,
  uniqueClasses,
} from "./people";
import { groupBy } from "./groupBy";
import { findSeries, rankCourse, readSearch } from "./searchTerms";

/** What a search turned out to be about, which decides what the results page shows. */
export type Resolution =
  | { kind: "none" }
  /** Core classes, by area. */
  | { kind: "core" }
  | {
      kind: "course";
      code: string;
      sections: Grades[];
      /** The search also asked for a semester or section, so these aren't all of the course's sections. */
      narrowed: boolean;
      /** Set when the search named one professor as well. */
      professor: string | null;
    }
  | { kind: "professor"; key: string; name: string; sections: Grades[]; narrowed: boolean }
  | {
      kind: "list";
      /** Set when the search is a subject, like CS. Its own courses then come first. */
      subject: string | null;
      professors: { key: string; name: string; sections: Grades[] }[];
      courses: { code: string; sections: Grades[] }[];
    };

const hasWordStarting = (text: string, token: string) =>
  text.split(" ").some((word) => word.startsWith(token));

// These mirror how the database matches a token (see createWhereString in the db package).
function tokenMatchesCourse(token: string, s: Grades): boolean {
  return (
    s.subject.toLowerCase().startsWith(token) ||
    s.catalogNumber.toLowerCase().startsWith(token) ||
    hasWordStarting((s.courseName ?? "").toLowerCase(), token)
  );
}

function tokenMatchesName(token: string, s: Grades): boolean {
  return hasWordStarting(instructorName(s).toLowerCase(), token);
}

/**
 * @param who picks one professor when several share the searched name (a key from groupByProfessor)
 */
export function resolveSearch(db: GradesDatabase, search: string, who?: string): Resolution {
  const read = readSearch(search);
  const tokens = tokenizeSearch(read);
  if (tokens.length === 0) return { kind: "none" };

  if (who) {
    const sections = getProfessorSections(db, who, search);
    if (sections.length > 0) {
      return { kind: "professor", key: who, name: newestName(sections), sections, narrowed: false };
    }
  }

  if (isCoreSearch(search)) return { kind: "core" };

  const matches = db.getSectionsBySearch(read);
  const series = findSeries(read);
  if (matches.length === 0 && series.length === 0) return { kind: "none" };

  const courses = groupBy(matches, courseCode);
  const compact = read.replace(/\s/g, "");
  const exactCode = [...courses.keys()].find((c) => c.replace(" ", "").toLowerCase() === compact);
  if (exactCode) return wholeCourse(db, matches.find((s) => courseCode(s) === exactCode)!, null);

  const professors = groupSectionsByProfessor(matches);
  const named = [...professors].filter(([, sections]) =>
    tokens.every((token) => sections.some((s) => tokenMatchesName(token, s)))
  );

  if (courses.size === 1 && series.length === 0) {
    const sample = matches[0]!;
    const [professorKey] = professors.size === 1 ? [...professors.keys()] : [];
    const needsName = tokens.some((t) => !matches.some((s) => tokenMatchesCourse(t, s)));
    const needsMore = tokens.some(
      (t) =>
        !matches.some((s) => tokenMatchesCourse(t, s)) &&
        !(professorKey && matches.some((s) => tokenMatchesName(t, s)))
    );
    if (!needsMore) return wholeCourse(db, sample, needsName ? professorKey! : null);
    return {
      kind: "course",
      code: courseCode(sample),
      sections: matches,
      narrowed: true,
      professor: professorKey ?? null,
    };
  }

  // Sections that matched because of the course, rather than because of who taught it.
  const namedIds = new Set(named.flatMap(([, sections]) => sections.map((s) => s.id)));
  const otherMatches = matches.filter((s) => !namedIds.has(s.id));

  if (named.length === 1 && otherMatches.length === 0) {
    const [key, own] = named[0]!;
    const name = newestName(own);
    return {
      kind: "professor",
      key,
      name,
      sections: getProfessorSections(db, key, name),
      narrowed: false,
    };
  }

  if (professors.size === 1 && named.length === 0) {
    const [[key, own]] = [...professors] as [[string, Grades[]]];
    if (tokens.some((t) => own.some((s) => tokenMatchesName(t, s)))) {
      return { kind: "professor", key, name: newestName(own), sections: uniqueClasses(own), narrowed: true };
    }
  }

  const subject = matches.find((s) => s.subject.toLowerCase() === compact)?.subject ?? null;
  const students = (sections: Grades[]) => sections.reduce((sum, s) => sum + s.totalStudents, 0);
  const startsWith = matches.find((s) => s.subject.toLowerCase() === tokens[0])?.subject ?? null;
  const rank = (code: string, sections: Grades[]) =>
    subject && sections[0]!.subject === subject
      ? -1
      : rankCourse(code, [...new Set(sections.map((s) => s.courseName ?? ""))], read, startsWith);
  const listed = groupBy(matches.filter((s) => s.subject === subject || !namedIds.has(s.id)), courseCode);
  for (const code of series) {
    const [courseSubject, catalogNumber] = code.split(" ") as [string, string];
    const sections = db.getSectionsByCourse(courseSubject, catalogNumber);
    if (sections.length > 0) listed.set(code, sections);
  }

  return {
    kind: "list",
    subject,
    professors: named
      .map(([key, sections]) => ({ key, name: newestName(sections), sections: uniqueClasses(sections) }))
      .sort((a, b) => b.sections.length - a.sections.length),
    courses: [...listed]
      .map(([code, sections]) => ({ code, sections, rank: rank(code, sections), students: students(sections) }))
      .sort((a, b) => a.rank - b.rank || b.students - a.students)
      .map(({ code, sections }) => ({ code, sections })),
  };
}

function wholeCourse(db: GradesDatabase, sample: Grades, professor: string | null): Resolution {
  return {
    kind: "course",
    code: courseCode(sample),
    sections: db.getSectionsByCourse(sample.subject, sample.catalogNumber),
    narrowed: false,
    professor,
  };
}
