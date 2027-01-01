/** A professor in matched_professor_data.json. The first half is only there if they have ratings. */
export interface Professor {
  department?: string;
  url?: string;
  quality_rating?: number;
  difficulty_rating?: number;
  /** -1 if there aren't enough ratings to say. */
  would_take_again?: number;
  original_rmp_format?: string;
  last_updated?: string;
  ratings_count?: number;
  tags?: string[];
  /** Null means someone checked, and they have no profile. */
  rmp_id?: string | null;

  instructor_id: string;
  /** Out of 5, like the course ratings. Null for new professors, who haven't given any grades. */
  overall_grade_rating: number | null;
  total_grade_count: number;
  course_ratings: Record<string, number>;
}

/** Professors by name, in lowercase. */
export type Professors = Record<string, Professor[]>;

/** A Rate My Professors profile. */
export interface Profile {
  id: string;
  name: string;
  department: string;
  quality: number;
  difficulty: number;
  wouldTakeAgain: number;
  ratings: number;
  /** Like "CS1337", as students typed them. */
  courses: string[];
}

export interface Review {
  date: string;
  /** Separated by "--". */
  ratingTags: string | null;
}

export interface Teacher {
  id: string;
  name: string;
  /** What they've given grades in or, if they're new, what they're about to teach. */
  courses: Set<string>;
  grades: Pick<Professor, "overall_grade_rating" | "total_grade_count" | "course_ratings">;
}

const NO_GRADES = { overall_grade_rating: null, total_grade_count: 0, course_ratings: {} };

const TAGS_KEPT = 5;
const POINTS: Record<string, number> = {
  "A+": 4,
  "A": 4,
  "A-": 3.67,
  "B+": 3.33,
  "B": 3,
  "B-": 2.67,
  "C+": 2.33,
  "C": 2,
  "C-": 1.67,
  "D+": 1.33,
  "D": 1,
  "D-": 0.67,
  "F": 0,
  "W": 0.67,
  "P": 4,
  "NP": 0,
};

/** "Smith, John A." and "John Smith" are both "john smith". The site looks professors up by this. */
export function normalizeName(name: string): string {
  const [last, first] = name
    .trim()
    .replace(/\s+[A-Z](\.[A-Z])*\.?\s*$/, "") // middle initials
    .replace(/([A-Z])\.([A-Z])/g, "$1 $2")
    .replace(/[’'ʻ`]/g, "")
    .replace(/[.\s-]+/g, " ")
    .toLowerCase()
    .split(",")
    .map((part) => part.trim());
  return first ? `${first} ${last}` : last!;
}

function shareWord(a: string, b: string): boolean {
  const words = new Set(a.split(" "));
  return b.split(" ").some((word) => words.has(word));
}

/** Everyone in the rows of every semester's CSV, also if they're new, and everyone already in the file. */
export function findTeachers(rows: Record<string, string>[], known: Professors): Teacher[] {
  const byId = new Map<string, { name: string; course: string; points: number; count: number }[]>();
  const scheduled = new Map<string, { name: string; course: string }[]>();
  for (const row of rows) {
    const id = row["instructor_id"]?.trim();
    const name = normalizeName(row["Instructor 1"] ?? "");
    // Sections without a known ID can say "none".
    if (!id || id === "none" || !name) continue;

    let [points, count] = [0, 0];
    for (const [grade, worth] of Object.entries(POINTS)) {
      const students = parseInt(row[grade] || "0", 10);
      points += worth * students;
      count += students;
    }
    const course = `${row["Subject"]}${row["Catalog Nbr"] ?? row["Catalog Number"]}`.replace(/\s+/g, "");
    if (count === 0) {
      scheduled.set(id, [...(scheduled.get(id) ?? []), { name, course }]);
      continue;
    }
    const sections = byId.get(id) ?? [];
    sections.push({ name, course, points, count });
    byId.set(id, sections);
  }

  const teachers = new Map<string, Teacher>();
  for (const [name, people] of Object.entries(known)) {
    for (const {
      instructor_id: id,
      overall_grade_rating,
      total_grade_count,
      course_ratings,
    } of people) {
      const grades = { overall_grade_rating, total_grade_count, course_ratings };
      teachers.set(id, { id, name, courses: new Set(Object.keys(course_ratings)), grades });
    }
  }
  for (const [id, sections] of byId) {
    const name = teachers.get(id)?.name ?? mostCommon(sections.map((s) => s.name));
    // A few sections have someone else's ID. If none have the right name, they changed it.
    const own = sections.filter((s) => shareWord(s.name, name));
    const grades = rate(own.length > 0 ? own : sections);
    teachers.set(id, { id, name, courses: new Set(Object.keys(grades.course_ratings)), grades });
  }
  for (const [id, sections] of scheduled) {
    const known = teachers.get(id);
    if (known && known.courses.size > 0) continue;
    const name = known?.name ?? mostCommon(sections.map((s) => s.name));
    teachers.set(id, { id, name, courses: new Set(sections.map((s) => s.course)), grades: NO_GRADES });
  }
  return [...teachers.values()];
}

function mostCommon(names: string[]): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

function rate(sections: { course: string; points: number; count: number }[]): Teacher["grades"] {
  const outOf5 = (of: typeof sections) => {
    const points = of.reduce((sum, s) => sum + s.points, 0);
    const count = of.reduce((sum, s) => sum + s.count, 0);
    return Math.round((points / count / 4) * 5 * 100) / 100;
  };
  const courses = [...new Set(sections.map((s) => s.course))];
  return {
    overall_grade_rating: outOf5(sections),
    total_grade_count: sections.reduce((sum, s) => sum + s.count, 0),
    course_ratings: Object.fromEntries(
      courses.map((course) => [course, outOf5(sections.filter((s) => s.course === course))])
    ),
  };
}

/** Whether two names could be one person's, like "jeff manzi" and "jeffrey manzi". */
function namesAgree(a: string, b: string): boolean {
  const [x, y] = [a.split(" "), b.split(" ")];
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (short.length > 1 && short.every((word) => long.includes(word))) return x[0] === y[0];

  const [first, other] = [x[0]!, y[0]!];
  return (
    x.at(-1) === y.at(-1) &&
    Math.min(first.length, other.length) >= 3 &&
    (first.startsWith(other) || other.startsWith(first))
  );
}

export interface Matches {
  /** Profiles by teacher ID. */
  matches: Map<string, Profile>;
  /** Pairs that look like the same person, but not surely enough to use. */
  unsure: { teacher: Teacher; profile: Profile }[];
  /** Teachers whose profile is gone. */
  gone: Teacher[];
}

/**
 * Finds teachers' profiles. Ones that are already in the file are kept, so correcting a match there is permanent.
 * Others need the same name and a course in common, or a name nobody else has.
 */
export function matchProfiles(
  teachers: Teacher[],
  known: Professors,
  profiles: Profile[]
): Matches {
  const rated = new Map(profiles.filter((p) => p.ratings > 0).map((p) => [p.id, p]));
  const before = new Map(
    Object.values(known).flatMap((people) => people.map((p) => [p.instructor_id, p.rmp_id]))
  );
  const matches: Matches["matches"] = new Map();
  const gone: Teacher[] = [];
  const left: Teacher[] = [];
  for (const teacher of teachers) {
    const id = before.get(teacher.id);
    const profile = id && rated.get(id);
    if (profile) matches.set(teacher.id, profile);
    else if (id !== null) left.push(teacher);
    if (id && !profile) gone.push(teacher);
  }

  const used = new Set([...matches.values()].map((p) => p.id));
  const free = [...rated.values()]
    .filter((p) => !used.has(p.id))
    .map((profile) => ({ profile, name: normalizeName(profile.name) }))
    // If someone has several profiles, the one with the most ratings is the one students use.
    .sort((a, b) => b.profile.ratings - a.profile.ratings);
  const count = (names: string[], name: string) => names.filter((n) => n === name).length;
  const teacherNames = teachers.map((t) => t.name);
  const profileNames = [...rated.values()].map((p) => normalizeName(p.name));

  const unsure: Matches["unsure"] = [];
  for (const teacher of left) {
    const open = free.filter(({ profile }) => !used.has(profile.id));
    const inCommon = ({ profile }: typeof free[number]) =>
      profile.courses.some((course) => teacher.courses.has(course));
    const found =
      open.find((p) => namesAgree(teacher.name, p.name) && inCommon(p)) ??
      open.find(
        ({ name }) =>
          name === teacher.name &&
          count(teacherNames, name) === 1 &&
          count(profileNames, name) === 1
      );
    if (found) {
      matches.set(teacher.id, found.profile);
      used.add(found.profile.id);
      continue;
    }
    const maybe = open.find(
      (p) => (shareWord(teacher.name, p.name) && inCommon(p)) || p.name === teacher.name
    );
    if (maybe) unsure.push({ teacher, profile: maybe.profile });
  }
  return {
    matches,
    unsure: unsure.filter(({ profile }) => !used.has(profile.id)),
    gone: gone.filter((teacher) => !matches.has(teacher.id)),
  };
}

/**
 * What students most often say, for each professor. Rate My Professors has its own list, but it's been empty since at
 * least December 2026. Ties go to what was said most recently.
 */
export function countTags(reviews: Map<string, Review[]>): Map<string, string[]> {
  const split = (review: Review) =>
    (review.ratingTags ?? "")
      .split("--")
      .map((tag) => tag.trim())
      .filter(Boolean);

  // Older reviews write some tags differently, like "LOTS OF HOMEWORK". The usual spelling is used for all of them.
  const spellings = new Map<string, number>();
  for (const review of [...reviews.values()].flat()) {
    for (const tag of split(review)) spellings.set(tag, (spellings.get(tag) ?? 0) + 1);
  }
  const usual = new Map<string, string>();
  for (const [tag] of [...spellings].sort((a, b) => a[1] - b[1])) usual.set(tag.toLowerCase(), tag);

  return new Map(
    [...reviews].map(([id, all]) => {
      const tags = new Map<string, { count: number; last: string }>();
      for (const review of all) {
        for (const key of new Set(split(review).map((tag) => tag.toLowerCase()))) {
          const { count, last } = tags.get(key) ?? { count: 0, last: "" };
          tags.set(key, { count: count + 1, last: review.date > last ? review.date : last });
        }
      }
      const top = [...tags].sort(
        ([a, x], [b, y]) => y.count - x.count || y.last.localeCompare(x.last) || a.localeCompare(b)
      );
      return [id, top.slice(0, TAGS_KEPT).map(([key]) => usual.get(key)!)];
    })
  );
}

/** The new contents of the file, in the same order as before with new professors last. */
export function buildProfessors(
  teachers: Teacher[],
  known: Professors,
  { matches }: Pick<Matches, "matches">,
  tags: Map<string, string[]>,
  now: Date
): Professors {
  const checked = new Set(
    Object.values(known)
      .flat()
      .filter((p) => p.rmp_id === null)
      .map((p) => p.instructor_id)
  );
  const result: Professors = {};
  for (const { id, name, grades } of teachers) {
    const profile = matches.get(id);
    (result[name] ??= []).push({
      ...(profile && {
        department: profile.department,
        url: `https://www.ratemyprofessors.com/professor/${profile.id}`,
        quality_rating: profile.quality,
        difficulty_rating: profile.difficulty,
        would_take_again: Math.round(profile.wouldTakeAgain),
        original_rmp_format: profile.name,
        last_updated: now.toISOString(),
        ratings_count: profile.ratings,
        tags: tags.get(profile.id) ?? [],
        rmp_id: profile.id,
      }),
      ...(checked.has(id) && { rmp_id: null }),
      instructor_id: id,
      ...grades,
    });
  }
  return result;
}
