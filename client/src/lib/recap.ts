import type { GradesDatabase, Semester, SemesterCourse } from "@utd-grades/db";
import { commonTitle, courseCode } from "./courses";
import { aggregate, formatCount, formatGpa, formatPercent, GRADE_COLORS, semesterIndex, semesterLabel, type Stats } from "./stats";

/** Below this, a class is too small to stand out for more than luck. */
const MIN_GRADES = 200;
/** So that no fact is about one professor. */
const MIN_PROFESSORS = 2;

export const FACTS_SHOWN = 6;

export interface Fact {
  label: string;
  value: string;
  detail: string;
  color: string;
  /** The grades it's based on. */
  stats: Stats;
  /** Set when it's about a course. */
  course?: { code: string; title: string; search: string };
}

export interface Recap {
  semester: Semester;
  summary: string;
  /** Everyone's grades. */
  stats: Stats;
  facts: Fact[];
}

/** Fun facts about the latest fall or spring. Summers have too few large classes to compare. */
export function getRecap(db: GradesDatabase): Recap | null {
  const semesters = db.getSemesterTotals().filter(({ semester }) => semester.season !== "Summer");
  semesters.sort((a, b) => semesterIndex(b.semester) - semesterIndex(a.semester));
  const latest = semesters[0];
  if (!latest) return null;
  const { semester } = latest;
  const before = semesters.find((s) => s.semester.season === semester.season && s.semester.year === semester.year - 1);

  const courses = getCourses(db, semester);
  const large = courses.filter((c) => c.stats.graded >= MIN_GRADES && c.professors >= MIN_PROFESSORS);
  const past = new Map((before ? getCourses(db, before.semester) : []).map((c) => [c.code, c.stats]));
  const improved = large.flatMap((c) => {
    const stats = past.get(c.code);
    return stats && stats.graded >= MIN_GRADES ? [{ ...c, was: stats.mean!, by: c.stats.mean! - stats.mean! }] : [];
  });

  const facts: Fact[] = [];
  function add<C extends Course>(course: C | undefined, fact: (course: C) => Omit<Fact, "course" | "stats">) {
    if (!course) return;
    const sections = db.getSectionsByCourse(course.subject, course.catalogNumber);
    facts.push({
      ...fact(course),
      stats: course.stats,
      course: {
        code: course.code,
        title: commonTitle(sections) ?? "",
        search: `${course.code} ${semesterLabel(semester)}`,
      },
    });
  }

  const stats = aggregate([latest]);
  add(highest(large, (c) => c.stats.mean!), ({ stats }) => ({
    label: "Highest GPA",
    value: formatGpa(stats.mean),
    detail: `${formatCount(stats.graded)} grades`,
    color: GRADE_COLORS["A"],
  }));
  add(highest(large, (c) => -c.stats.mean!), ({ stats }) => ({
    label: "Lowest GPA",
    value: formatGpa(stats.mean),
    detail: `${formatCount(stats.graded)} grades`,
    color: GRADE_COLORS["F"],
  }));
  add(highest(improved.filter((c) => c.by >= 0.01), (c) => c.by), ({ by, was, stats }) => ({
    label: "Most improved",
    value: `+${by.toFixed(2)}`,
    detail: `From ${formatGpa(was)} to ${formatGpa(stats.mean)} in a year`,
    color: GRADE_COLORS["B"],
  }));
  add(highest(courses, (c) => c.stats.students), ({ stats }) => ({
    label: "Most popular",
    value: formatCount(stats.students),
    detail: "students",
    color: GRADE_COLORS["B-"],
  }));
  // Some semesters have no withdrawals on record.
  if (stats.withdrew > 0) {
    add(highest(large, (c) => c.stats.withdrew / c.stats.students), ({ stats }) => ({
      label: "Most dropped",
      value: formatPercent(stats.withdrew / stats.students),
      detail: `${formatCount(stats.withdrew)} of ${formatCount(stats.students)} withdrew`,
      color: "#8c8c8c",
    }));
  }
  const topGrades = stats.counts[0]!;
  if (topGrades > 0) {
    facts.push({
      label: "A+ grades",
      value: `1 in ${Math.round(stats.graded / topGrades)}`,
      detail: `${formatCount(topGrades)} in all`,
      color: GRADE_COLORS["A+"],
      stats,
    });
  }

  return {
    semester,
    stats,
    summary: `${formatCount(stats.graded)} grades, with a mean GPA of ${formatGpa(stats.mean)}${
      before ? `, ${compare(stats.mean!, aggregate([before]).mean!)} ${semesterLabel(before.semester)}` : ""
    }.`,
    facts,
  };
}

type Course = SemesterCourse & { code: string; stats: Stats };

/** The ones with the most students first, so that they win ties. */
function getCourses(db: GradesDatabase, semester: Semester): Course[] {
  return db
    .getSemesterCourses(semester)
    .map((course) => ({ ...course, code: courseCode(course), stats: aggregate([course]) }))
    .sort((a, b) => b.stats.students - a.stats.students);
}

function highest<T>(items: T[], getValue: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>(
    (best, item) => (best === undefined || getValue(item) > getValue(best) ? item : best),
    undefined
  );
}

/** Compares them as they're shown, with two decimals. */
function compare(now: number, then: number): string {
  const change = Number(formatGpa(now)) - Number(formatGpa(then));
  if (Math.abs(change) < 0.005) return "the same as";
  return `${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(2)} from`;
}
