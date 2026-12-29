import type { Grades, GradesDatabase, RMPInstructor } from "@utd-grades/db";
import { groupBy } from "./groupBy";

interface NamedPerson {
  name: string;
  netId: string | null;
}

export function instructorName(section: Grades): string {
  const { first, last } = section.instructor1!;
  return first ? `${first} ${last}` : last;
}

/**
 * Names are spelled inconsistently across semesters ("Jason W Smith" vs "Jason Smith"), so matching uses the last
 * name plus the first word of the first name.
 */
export function nameKey(name: string): string {
  const words = name.trim().toLowerCase().split(/\s+/);
  const last = words[words.length - 1]!;
  return words.length > 1 ? `${last}|${words[0]}` : last;
}

/** Some rows have a placeholder where the NetID should be. */
function realNetId(netId: string | null): string | null {
  return netId && netId.length > 2 && netId !== "none" ? netId : null;
}

/**
 * Groups items by professor. Items are matched by NetID; ones without a NetID join the professor with the same name,
 * unless several professors share it. The group's key is the NetID, or the name key for professors without one.
 */
export function groupByProfessor<T>(items: T[], identify: (item: T) => NamedPerson): Map<string, T[]> {
  const netIdsByName = new Map<string, Set<string>>();
  for (const item of items) {
    const { name, netId } = identify(item);
    const id = realNetId(netId);
    if (!id) continue;
    const key = nameKey(name);
    if (!netIdsByName.has(key)) netIdsByName.set(key, new Set());
    netIdsByName.get(key)!.add(id);
  }

  return groupBy(items, (item) => {
    const { name, netId } = identify(item);
    const id = realNetId(netId);
    if (id) return id;
    const key = nameKey(name);
    const candidates = netIdsByName.get(key);
    return candidates?.size === 1 ? [...candidates][0]! : key;
  });
}

export function groupSectionsByProfessor(sections: Grades[]): Map<string, Grades[]> {
  return groupByProfessor(sections, (s) => ({ name: instructorName(s), netId: s.instructor1NetId }));
}

/** The professor's name as spelled in their newest section. */
export function newestName(sections: Grades[]): string {
  return instructorName(
    sections.reduce((a, b) => (b.semester.year > a.semester.year ? b : a))
  );
}

/** Counts a class once if it's there under several subjects. Those listings all have the whole class's grades. */
export function uniqueClasses(sections: Grades[]): Grades[] {
  return [...groupBy(sections, (s) => s.classId).values()].map(
    (listings) => listings.find((s) => s.id === s.classId) ?? listings[0]!
  );
}

/** Everything a professor has taught, including older sections recorded without their NetID. */
export function getProfessorSections(db: GradesDatabase, key: string, name: string): Grades[] {
  const words = name.trim().split(/\s+/);
  const sameName = db.getSectionsBySearch(
    words.length > 1 ? `${words[0]} ${words[words.length - 1]}` : name
  );
  const byId = new Map([...sameName, ...db.getSectionsByNetId(key)].map((s) => [s.id, s]));
  return uniqueClasses(groupSectionsByProfessor([...byId.values()]).get(key) ?? []);
}

// normalize name with RMP standard (from Evan's Python script)
// https://github.com/emw8105/professor-ratings-script/blob/main/aggregator.py
export function normalizeName(name: string): string[] {
  name = name
    .trim()
    .replace(/\s*,\s*/g, ", ") // Standardize comma spacing
    .replace(/(\b[A-Z])\s+(?=[A-Z][a-z]+)/g, "") // Remove middle initials
    .replace(/([A-Z])\.([A-Z])/g, "$1 $2") // Add space between initials (e.g., "J.P." → "J P")
    .replace(/[.\s]+/g, " ") // Remove periods and extra spaces
    .replace(/[’'ʻ`]/g, "") // Remove different types of apostrophes
    .replace(/-/g, " ") // Replace hyphens with spaces
    .toLowerCase();

  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length < 3) return [name];
  return [name, ...parts.slice(1, -1).map((_, i) => parts.toSpliced(i + 1, 1).join(" "))];
}

/** The professor's Rate My Professors entry, if we can tell which one is theirs. */
export function findRating(db: GradesDatabase, sections: Grades[]): RMPInstructor | null {
  const netId = sections.map((s) => realNetId(s.instructor1NetId)).find((id) => id !== null);
  const byNetId = netId ? db.getInstructorByNetId(netId) : null;
  if (byNetId) return byNetId;

  const candidates = new Map<string, RMPInstructor>();
  for (const name of normalizeName(newestName(sections))) {
    for (const instructor of db.getInstructorsByName(name)) {
      candidates.set(instructor.instructor_id, instructor);
    }
  }
  if (candidates.size <= 1) return [...candidates.values()][0] ?? null;

  // Several people share the name: only trust one that's listed as teaching one of these courses.
  const courses = new Set(sections.map((s) => `${s.subject}${s.catalogNumber}`));
  return (
    [...candidates.values()].find((instructor) =>
      [...courses].some((course) => db.getCourseRating(instructor.instructor_id, course) !== null)
    ) ?? null
  );
}

/** The month a rating was collected, like "March 2025". */
export function ratingDate(rating: RMPInstructor): string | null {
  const [year, month] = (rating.last_updated ?? "").split("-").map(Number);
  if (!year || !month) return null;
  return new Date(year, month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** What students most often say about a professor on Rate My Professors. */
export function ratingTags(rating: RMPInstructor | null): string[] {
  return (rating?.tags ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => (tag === "EXTRA CREDIT" ? "Extra credit" : tag));
}
