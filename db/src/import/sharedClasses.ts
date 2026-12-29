import type { GradesRow } from "../types/GradesRow";

const COUNTS = [
  "aPlus", "a", "aMinus", "bPlus", "b", "bMinus", "cPlus", "c", "cMinus", "dPlus", "d", "dMinus", "f",
  "cr", "nc", "p", "w", "i", "nf",
] as const;

const students = (row: GradesRow) => COUNTS.reduce((sum, key) => sum + row[key], 0);

/** "Real Estate (3 Semester Credit Hours)" is the same title as "Real Estate". */
const normalizeTitle = (title: string) =>
  title
    .replace(/\([^()]*credit hours\)/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/**
 * Some classes are listed under several subjects, like CS 2305.004 and CE 2305.004: one room and one professor, but the
 * school reports the students of each listing separately. This gives every listing the grades of the whole class.
 *
 * Listings are only taken to be the same class if everything but the subject matches, title included, since unrelated
 * classes can share a number, section and professor.
 */
export function combineSharedClasses(rows: GradesRow[], getString: (id: number) => string): GradesRow[] {
  const courseSizes = new Map<string, number>();
  const classes = new Map<string, GradesRow[]>();
  const courseOf = (row: GradesRow) => `${row.subject}|${row.catalogNumber}`;

  for (const row of rows) {
    courseSizes.set(courseOf(row), (courseSizes.get(courseOf(row)) ?? 0) + students(row));
    if (row.instructor1 === null) continue;
    const title = row.courseName === null ? "" : normalizeTitle(getString(row.courseName));
    const key = [row.semester, row.catalogNumber, row.section, row.instructor1, title].join("|");
    const listings = classes.get(key);
    if (listings) listings.push(row);
    else classes.set(key, [row]);
  }

  const combined = new Map<number, GradesRow>();
  for (const listings of classes.values()) {
    if (new Set(listings.map((row) => row.subject)).size < 2) continue;
    // The bigger course is where most people would look for it.
    const main = listings.reduce((a, b) =>
      courseSizes.get(courseOf(b))! > courseSizes.get(courseOf(a))! ? b : a
    );
    const totals = Object.fromEntries(
      COUNTS.map((key) => [key, listings.reduce((sum, row) => sum + row[key], 0)])
    ) as Pick<GradesRow, (typeof COUNTS)[number]>;
    for (const row of listings) {
      const others = listings.filter((other) => other.subject !== row.subject);
      combined.set(row.id, {
        ...row,
        ...totals,
        classId: main.id,
        sharedWith: others.map((other) => getString(other.subject)).sort().join(","),
      });
    }
  }
  return rows.map((row) => combined.get(row.id) ?? row);
}
