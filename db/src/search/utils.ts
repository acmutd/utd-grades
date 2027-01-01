import type { RMPInstructor } from "@utd-grades/db";
import type { ParamsObject } from "sql.js";
import { GPA_POINTS, LETTER_GRADES } from "../types/Grades";
import type { Grades, LetterGrade, Season } from "../types/Grades";

// "Graded" buckets (includeNonGraded = false) are returned in the same order as
// LETTER_GRADES (A+ through F) so they can be zipped against it directly.
function getGrades(row: ParamsObject, includeNonGraded: boolean): number[] {
  const ret = [
    row["aPlus"],
    row["a"],
    row["aMinus"],
    row["bPlus"],
    row["b"],
    row["bMinus"],
    row["cPlus"],
    row["c"],
    row["cMinus"],
    row["dPlus"],
    row["d"],
    row["dMinus"],
    row["f"],
  ];
  if (includeNonGraded) {
    ret.push(row["cr"], row["nc"], row["p"], row["w"], row["i"], row["nf"]);
  }
  return ret as number[];
}

function getGradedCounts(row: ParamsObject): [LetterGrade, number][] {
  return zip([...LETTER_GRADES], getGrades(row, false));
}

function getMeanGpa(row: ParamsObject): number | null {
  let totalGraded = 0;
  let totalPoints = 0;

  for (const [letter, count] of getGradedCounts(row)) {
    totalGraded += count;
    totalPoints += GPA_POINTS[letter] * count;
  }

  return totalGraded === 0 ? null : totalPoints / totalGraded;
}

function getMedianGrade(row: ParamsObject): LetterGrade | null {
  const gradedCounts = getGradedCounts(row);
  const totalGraded = gradedCounts.reduce((acc, [, count]) => acc + count, 0);
  if (totalGraded === 0) return null;

  // Walk from F (lowest) up to A+ (highest) so a tie between two buckets resolves to the
  // lower one -- the standard "lower median" convention for ordinal/bucketed data.
  const target = Math.ceil(totalGraded / 2);
  let cumulative = 0;
  for (let i = gradedCounts.length - 1; i >= 0; i--) {
    const [letter, count] = gradedCounts[i]!;
    cumulative += count;
    if (cumulative >= target) return letter;
  }

  return null; // unreachable: cumulative reaches totalGraded, which is >= target
}

// The percents are based on the Grade Points per Semester Hour (see https://catalog.utdallas.edu/now/undergraduate/policies/academic)
// For example, earning an A yields 4 out of 4 possible grade points, so it corresponds to 100%
// For example, earning a C+ yields 2.330 out of 4 possible grade points, so it corresponds to 58.25%
function getAverage(row: ParamsObject): number {
  // FIXME: we currently don't include F here. I feel like we should, but technically you didn't earn a grade if you got an F? not sure
  // RESOLVED (2026-09-22): F is now included below. This also fixes getTotalStudents(), which relies on the same getGrades() buckets
  // and was silently undercounting anyone who received an F. getTotalStudents() was incorrect for over 4 years.
  const percentOfGradePoints = [
    1, 1, 0.9175, 0.8325, 0.75, 0.6675, 0.5825, 0.5, 0.4175, 0.3325, 0.25, 0.1675, 0,
  ];
  const grades = getGrades(row, false);

  let totalStudents = 0;
  let gradePoints = 0;

  for (const [numStudents, percent] of zip(grades, percentOfGradePoints)) {
    totalStudents += numStudents;
    gradePoints += percent * numStudents;
  }

  return gradePoints / totalStudents;
}

function getTotalStudents(row: ParamsObject): number {
  const grades = getGrades(row, true);
  return grades.reduce((acc, x) => acc + x, 0);
}

export function rowToGrades(row: ParamsObject): Grades | null {
  if (row["gradesId"] === undefined) return null;

  const [instructor1First, instructor1Last] = splitName(row["instructor1"] as string); // FIXME (no professor)

  const [season, year] = parseSemester(row["semester"] as string);

  return {
    id: row["gradesId"] as number,
    semester: {
      season,
      year,
    },
    subject: row["subject"] as string,
    catalogNumber: row["catalogNumber"] as string,
    courseName: (row["courseName"] as string | null) ?? null,
    section: row["section"] as string,
    aPlus: row["aPlus"] as number,
    a: row["a"] as number,
    aMinus: row["aMinus"] as number,
    bPlus: row["bPlus"] as number,
    b: row["b"] as number,
    bMinus: row["bMinus"] as number,
    cPlus: row["cPlus"] as number,
    c: row["c"] as number,
    cMinus: row["cMinus"] as number,
    dPlus: row["dPlus"] as number,
    d: row["d"] as number,
    dMinus: row["dMinus"] as number,
    f: row["f"] as number,
    cr: row["cr"] as number,
    nc: row["nc"] as number,
    p: row["p"] as number,
    w: row["w"] as number,
    i: row["i"] as number,
    nf: row["nf"] as number,
    instructor1: {
      first: instructor1First,
      last: instructor1Last,
    },
    instructor1NetId: (row["instructor1NetId"] as string | null) ?? null,
    // TODO (more professors)
    instructor2: null,
    instructor3: null,
    instructor4: null,
    instructor5: null,
    instructor6: null,

    classId: row["classId"] as number,
    sharedWith: (row["sharedWith"] as string | null)?.split(",") ?? [],

    totalStudents: getTotalStudents(row),
    average: getAverage(row),
    stats: {
      mean: getMeanGpa(row),
      median: getMedianGrade(row),
    },
  };
}

export function rowToInstructor(row: ParamsObject): RMPInstructor | null {
  return {
    name: row["name"] as string,
    rmp_id: row["rmp_id"] as string,
    url: row["url"] as string,
    instructor_id: row["instructor_id"] as string,
    quality_rating: row["quality_rating"] as number,

    difficulty_rating: row["difficulty_rating"] as number,
    would_take_again: row["would_take_again"] as number,
    ratings_count: row["ratings_count"] as number,
    tags: row["tags"] as string,
    course_ratings: row["course_ratings"] as string,
    overall_grade_rating: row["overall_grade_rating"] as number,
    total_grade_count: row["total_grade_count"] as number,
    last_updated: row["last_updated"] as string | null,
  };
}

export function parseSeason(s: string): Season {
  if (s !== "Spring" && s !== "Summer" && s !== "Fall") {
    throw new Error(`"${s}" is not a season.`);
  }
  return s;
}

export function parseSemester(semester: string): [season: Season, year: number] {
  const [season, year] = semester.split(" ");
  if (!season || !year) {
    throw new Error(`Invalid semester name: ${semester}`);
  }
  return [parseSeason(season), parseInt(year)];
}

export const SEASONS: Record<Season, number> = {
  Spring: 0,
  Summer: 1,
  Fall: 2,
};

/**
 * Split a search into tokens: first on whitespace, then on other criteria.
 * The regex matches variable-credit courses with an optional section (4V12, 4V12.001), all courses.sec (####.xxx)
 * strings, standalone numbers, and standalone non-numeric words.
 */
export function tokenizeSearch(search: string): string[] {
  return search
    .split(/\s/)
    .flatMap((x) =>
      Array.from(x.matchAll(/\d[a-z]\d{2}(?:\.\S*)?|\d{4}\.\S*|\d+|\D+/gi), (m) => m[0])
    );
}

export function createWhereString(search: string): string {
  /*
  subject: 'CS' should match 'CS' but not 'HCS'
  courseSection: '33' should match '3377' but not '1336'
  courseName: 'Computer' should match 'Computer Science 2'
  semester: '20', '18', '2018', 'Fall' should all match 'Fall 2018'
  instructor1: 'John', 'Cole' should match 'John Cole'. 'Ali' should match 'Alice' but not 'Salisbury'
   */

  return tokenizeSearch(search)
    .map((token) => token.replace(/'/g, "''")) // escape quotes, so names like O'Brien don't end the string early
    .map(
      (s) => `(
      subject LIKE '${s}%' OR
      courseSection LIKE '${s}%' OR
      courseName LIKE '${s}%' OR
      courseName LIKE '% ${s}%' OR
      semester LIKE '%${s}%' OR
      instructor1 LIKE '${s}%' OR
      instructor1 LIKE '% ${s}%'
    )`
    )
    .join(" AND ");
}

export function splitName(name: string): [first: string, last: string] {
  const space = name.lastIndexOf(" ");
  return [name.substring(0, space), name.substring(space + 1)];
}

export function zip<A, B>(as: A[], bs: B[]): [A, B][] {
  return as.map((a, i) => [a, bs[i]!]);
}
