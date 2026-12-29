import { GradesDatabase } from "@utd-grades/db";
import { readFile } from "node:fs/promises";
import initSqlJs from "sql.js";
import { beforeAll, describe, expect, test } from "vitest";
import { groupCourses, groupProfessors } from "./courses";
import {
  gradeBars,
  measure,
  periods,
  shareTicks,
  split,
  type MetricKey,
} from "./explore";
import { groupByProfessor } from "./people";
import { getPitch, POPULAR_SHOWN, TO_TRY_SHOWN, TOTALS } from "./pitch";
import { bestOf, FEW_STUDENTS, rankGroups, type Priority } from "./rank";
import { resolveSearch } from "./resolveSearch";
import {
  filterRows,
  parseResultsQuery,
  parseSearchString,
  sectionRow,
  sortQuery,
  sortValue,
  sortRows,
  stringifySearch,
} from "./resultsQuery";
import {
  aggregate,
  meanBySemester,
  semesterFromIndex,
  semesterIndex,
} from "./stats";
import { buildSuggestionIndex, SEARCH_EXAMPLES, SEARCH_PLACEHOLDER, suggest, type SuggestionIndex } from "./suggest";

let db: GradesDatabase;
let index: SuggestionIndex;

beforeAll(async () => {
  const SQL = await initSqlJs();
  const file = new URL("../../../db/utdgrades.sqlite3", import.meta.url);
  db = new GradesDatabase(new SQL.Database(new Uint8Array(await readFile(file))));
  index = buildSuggestionIndex(db);
});

function resolve<K extends string>(search: string, kind: K, who?: string) {
  const resolution = resolveSearch(db, search, who);
  if (resolution.kind !== kind) throw new Error(`${search}: expected ${kind}, got ${resolution.kind}`);
  return resolution as Extract<typeof resolution, { kind: K }>;
}

describe("resolveSearch", () => {
  test.each(["CS 3345", "cs3345", " cs 3345 "])("%j is a course", (search) => {
    const course = resolve(search, "course");
    expect(course.code).toBe("CS 3345");
    expect(course.narrowed).toBe(false);
    expect(course.professor).toBeNull();
  });

  test("a course plus a semester is narrowed to it", () => {
    const course = resolve("CS 3345 Fall 2023", "course");
    expect(course.narrowed).toBe(true);
    expect(course.sections.every((s) => s.semester.season === "Fall" && s.semester.year === 2023)).toBe(true);
  });

  test("a course plus a professor shows the course with them picked", () => {
    const groups = groupProfessors(db, resolve("CS 3345", "course").sections);
    const biggest = sortRows(groups, { search: "", sortField: "students" })[0]!;
    const course = resolve(`CS 3345 ${biggest.title}`, "course");
    expect(course.narrowed).toBe(false);
    expect(course.professor).toBe(biggest.key);
  });

  test("a full name is a professor, with all of their sections", () => {
    const group = groupProfessors(db, resolve("CS 3345", "course").sections)[0]!;
    const professor = resolve(group.title, "professor", group.key);
    expect(professor.sections.length).toBeGreaterThanOrEqual(group.sections.length);
    expect(groupCourses(db, professor.sections, null).map((g) => g.key)).toContain("CS 3345");
  });

  test("broad searches list what they match", () => {
    expect(resolve("Smith", "list").professors.length).toBeGreaterThan(1);
    expect(resolve("calculus", "list").courses.length).toBeGreaterThan(1);
  });

  test("a subject lists its own courses first, biggest first", () => {
    for (const search of ["CS", "math", "EE"]) {
      const { subject, courses } = resolve(search, "list");
      expect(subject).toBe(search.toUpperCase());
      const own = courses.filter((c) => c.code.startsWith(`${subject} `));
      expect(own.length).toBeGreaterThan(20);
      expect(courses.slice(0, own.length)).toEqual(own);
      const students = own.map((c) => aggregate(c.sections).students);
      expect(students).toEqual(students.toSorted((a, b) => b - a));
      const [, number] = own[0]!.code.split(" ");
      expect(own[0]!.sections).toHaveLength(db.getSectionsByCourse(subject!, number!).length);
      expect(own[0]!.code).toBe(
        `${subject} ${db.getBiggestCourses(1, subject!)[0]!.catalogNumber}`
      );
    }
    expect(resolve("calculus", "list").subject).toBeNull();
  });

  test("nothing", () => {
    expect(resolveSearch(db, "").kind).toBe("none");
    expect(resolveSearch(db, "zzzzqqq").kind).toBe("none");
    expect(resolveSearch(db, "'; DROP TABLE grades").kind).toBe("none");
  });
});

describe("stats", () => {
  // Worked out separately from the raw CSVs.
  test.each([
    { code: "CS 3345", mean: 3.22, median: "B+", students: 9251, sections: 179, professors: 23, upcoming: 7 },
    { code: "MATH 2413", mean: 2.33, median: "B-", students: 13400, sections: 324, professors: 36, upcoming: 5 },
  ])("$code matches the raw data", (expected) => {
    const groups = groupProfessors(db, resolve(expected.code, "course").sections);
    const sections = groups.flatMap((g) => g.sections);
    const stats = aggregate(sections);
    expect(sections.length).toBe(expected.sections);
    expect(stats.mean).toBeCloseTo(expected.mean, 2);
    expect(stats.median).toBe(expected.median);
    expect(stats.students).toBe(expected.students);
    expect(groups.length).toBe(expected.professors);
    expect(groups.filter((g) => g.upcoming).length).toBe(expected.upcoming);
  });

  test("one section matches the database's own stats", () => {
    for (const section of resolve("CS 3345", "course").sections.filter((s) => s.totalStudents > 0)) {
      const stats = aggregate([section]);
      expect(stats.students).toBe(section.totalStudents);
      expect(stats.median).toBe(section.stats.median);
      if (section.stats.mean !== null) expect(stats.mean).toBeCloseTo(section.stats.mean, 10);
    }
  });

  test("semesters are in order", () => {
    const trend = meanBySemester(resolve("CS 3345", "course").sections);
    expect(trend.map((p) => p.semester)).toEqual(trend.map((p) => p.semester).toSorted((a, b) => a - b));
    expect(semesterFromIndex(semesterIndex({ season: "Fall", year: 2024 }))).toEqual({ season: "Fall", year: 2024 });
  });
});

describe("results query", () => {
  test("links from the old site still work", () => {
    const url = "?search=CS+3345&sectionId=1337&sortField=median&sortDirection=ASC&filterField=median&filterMinValue=9&nextSem=1";
    const query = parseResultsQuery(parseSearchString(url));
    expect(query).toEqual({
      search: "CS 3345",
      sectionId: 1337,
      sortField: "median",
      sortDirection: "ASC",
      filterField: "median",
      filterMinValue: 9,
      nextSem: "1",
    });
    expect(stringifySearch({ ...query })).toBe(url);
  });

  test("ignores nonsense", () => {
    expect(parseResultsQuery({ search: "1337", sectionId: "abc", sortField: "toString", filterField: "x" })).toEqual({
      search: "1337",
    });
  });

  test("sorts and filters by median", () => {
    const groups = groupProfessors(db, resolve("MATH 2413", "course").sections);
    const query = { search: "", sortField: "median", filterField: "median", filterMinValue: 9 } as const;
    const medians = sortRows(filterRows(groups, query), query).map((g) => g.stats.median);
    expect(medians.length).toBeGreaterThan(0);
    expect(medians.length).toBeLessThan(groups.length);
    expect(medians.every((m) => ["A+", "A", "A-", "B+"].includes(m!))).toBe(true);
    // rows without grades go last in both directions
    for (const sortDirection of ["ASC", undefined] as const) {
      const sorted = sortRows(groups, { search: "", sortField: "mean", sortDirection });
      const graded = sorted.filter((g) => g.stats.mean !== null);
      expect(graded.length).toBeLessThan(groups.length);
      expect(sorted.slice(0, graded.length)).toEqual(graded);
    }
  });
});

describe("sections view", () => {
  test("lists newest first, and can be sorted and filtered", () => {
    const rows = resolve("CS 3345", "course").sections.filter((s) => s.totalStudents > 0).map(sectionRow);
    const query = { search: "", view: "sections" } as const;
    expect(sortValue(query)).toBe("recent");
    const recent = sortRows(rows, query);
    expect(recent[0]!.section.semester).toEqual({ season: "Spring", year: 2026 });
    expect(recent.map((r) => r.recency)).toEqual(recent.map((r) => r.recency!).toSorted((a, b) => b - a));

    const byMean = { ...query, ...sortQuery("mean", query) };
    expect(byMean.sortField).toBe("mean");
    const best = sortRows(rows, byMean);
    expect(best[0]!.stats.mean).toBe(Math.max(...rows.map((r) => r.stats.mean ?? 0)));
  });
});

test("the biggest courses match their own pages", () => {
  const biggest = db.getBiggestCourses(6);
  expect(biggest.length).toBe(6);
  const { subject, catalogNumber } = biggest[0]!;
  const whole = aggregate(db.getSectionsByCourse(subject, catalogNumber));
  expect(aggregate([biggest[0]!])).toEqual(whole);
  expect(db.getBiggestCourses(6, "CS").every((course) => course.subject === "CS")).toBe(true);
});

describe("suggest", () => {
  test("finds courses by code or title, and professors by name", () => {
    expect(suggest(index, "cs33")[0]).toMatchObject({ kind: "course" });
    expect(suggest(index, "CS 3345")[0]).toMatchObject({ label: "CS 3345" });
    expect(suggest(index, "differential calc").map((s) => s.label)).toContain("MATH 2413");
    expect(suggest(index, "o'brien").some((s) => s.kind === "professor")).toBe(true);
    expect(suggest(index, "smith").length).toBeLessThanOrEqual(7);
    expect(suggest(index, "")).toEqual([]);
  });

  test("every example finds something", () => {
    const kinds = SEARCH_EXAMPLES.map(({ search }) => resolveSearch(db, search).kind);
    expect(kinds).toEqual(["course", "list", "professor", "course", "course", "course"]);
    for (const search of [SEARCH_EXAMPLES.at(-1)!.search, SEARCH_PLACEHOLDER]) {
      const { sections } = resolve(search, "course");
      expect(sections).toHaveLength(1);
      expect(sections[0]!.totalStudents).toBeGreaterThan(0);
    }
  });

  test("the most popular courses come first", () => {
    const biggest = db.getBiggestCourses(4, "CS").map((c) => `CS ${c.catalogNumber}`);
    expect(suggest(index, "cs").slice(0, 4).map((s) => s.label)).toEqual(biggest);
  });

  test("every suggested professor leads to their page", () => {
    const failures = suggestions(Number(process.env["PROFESSOR_SAMPLE"] ?? 30)).filter((s) => {
      const resolution = resolveSearch(db, s.search, s.who);
      return resolution.kind !== "professor" || resolution.key !== s.who;
    });
    expect(failures.map((s) => `${s.label} (${s.who})`)).toEqual([]);
  }, 60_000);

  function suggestions(count: number) {
    const professors = index.filter((e) => e.kind === "professor");
    const step = Math.max(1, Math.floor(professors.length / count));
    return professors.filter((_, i) => i % step === 0);
  }
});

describe("explore", () => {
  const none = new Set<number>();
  const load = () => groupProfessors(db, resolve("CS 1337", "course").sections);

  test("every way of splitting a course covers all of its students", () => {
    const groups = load();
    const sections = groups.flatMap((g) => g.sections);
    const total = aggregate(sections).graded;
    const count = (parts: { sections: typeof sections }[]) =>
      parts.reduce((sum, part) => sum + aggregate(part.sections).graded, 0);
    for (const by of ["group", "season", "size"] as const) expect(count(split(groups, by))).toBe(total);
    for (const kind of ["year", "semester"] as const) expect(count(periods(sections, kind))).toBe(total);
  });

  test("a school year runs from fall to summer", () => {
    const sections = load().flatMap((g) => g.sections);
    const year = periods(sections, "year").find((p) => p.label === "2023–24")!;
    const semesters = new Set(year.sections.map((s) => `${s.semester.season} ${s.semester.year}`));
    expect([...semesters].sort()).toEqual(["Fall 2023", "Spring 2024", "Summer 2024"]);
  });

  test("bars add up, however they're condensed", () => {
    const stats = aggregate(load().flatMap((g) => g.sections));
    const options = { whole: false, running: false, others: false };
    const total = (o: typeof options) => gradeBars(stats, o).reduce((sum, bar) => sum + bar.count, 0);
    expect(total(options)).toBe(stats.graded);
    expect(total({ ...options, whole: true })).toBe(stats.graded);
    expect(total({ ...options, others: true })).toBe(stats.students);
    expect(gradeBars(stats, { ...options, running: true }).at(-1)).toMatchObject({ key: "F", share: 1 });
  });

  test("gridlines are evenly spaced and reach the top", () => {
    expect(shareTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(shareTicks(0.6)).toEqual([0, 0.2, 0.4, 0.6]);
    for (const top of [0.05, 0.13, 0.31, 0.47, 0.81]) expect(shareTicks(top).at(-1)).toBeGreaterThanOrEqual(top);
  });

  test("semesters without withdrawal data don't count as nobody withdrawing", () => {
    const semesters = db.getSemestersWithoutWithdrawals();
    expect(semesters).toEqual(
      expect.arrayContaining([
        { season: "Spring", year: 2019 },
        { season: "Summer", year: 2020 },
      ])
    );
    const missing = new Set(semesters.map(semesterIndex));
    const sections = load().flatMap((g) => g.sections);
    const spring2019 = sections.filter((s) => s.semester.season === "Spring" && s.semester.year === 2019);
    expect(measure("w", spring2019, missing)).toBeNull();
    expect(measure("dfw", spring2019, missing)).toBeNull();
    expect(measure("gpa", spring2019, missing)).not.toBeNull();
    expect(measure("w", sections, missing)!).toBeGreaterThan(measure("w", sections, none)!);
  });

  test("measures agree with the stats they come from", () => {
    const group = load().find((g) => g.rating?.quality_rating && g.stats.graded > 0)!;
    const get = (key: MetricKey) => measure(key, group.sections, none);
    expect(get("gpa")).toBe(group.stats.mean);
    expect(get("students")).toBe(group.stats.students);
    expect(get("size")! * group.sections.length).toBeCloseTo(group.stats.students);
    expect(measure("gpa", [], none)).toBeNull();
  });
});

describe("rankGroups", () => {
  const priorities = new Set<Priority>(["grades", "passing", "reviews"]);
  const rank = (search: string) => rankGroups(groupProfessors(db, resolve(search, "course").sections), priorities, new Set());
  const make = (graded: number, mean: number, quality: number | null = null) => {
    const base = rank("CS 1337").find((g) => g.rating)!;
    const rating = quality && { ...base.rating!, quality_rating: quality, ratings_count: 100 };
    return { ...base, rating: rating || null, stats: { ...aggregate([]), graded, mean } };
  };

  test("a few lucky students don't beat a long record", () => {
    const [tiny, proven] = rankGroups([make(10, 3.6), make(1000, 3.4), make(1000, 2.6)], priorities, new Set());
    expect(proven!.match!).toBeGreaterThan(tiny!.match!);
  });

  test("higher grades and better reviews both help", () => {
    const [low, high] = rankGroups([make(1000, 2.6), make(1000, 3.4)], priorities, new Set());
    expect(high!.match!).toBeGreaterThan(low!.match!);
    const [bad, good] = rankGroups([make(1000, 3, 2), make(1000, 3, 4.5)], priorities, new Set());
    expect(good!.match!).toBeGreaterThan(bad!.match!);
  });

  test("only the chosen priorities count", () => {
    const pair = [make(1000, 3.5, 2), make(1000, 2.5, 4.5)];
    const best = (priority: Priority) => {
      const [a, b] = rankGroups(pair, new Set([priority]), new Set());
      return a!.match! > b!.match! ? "grades" : "reviews";
    };
    expect(best("grades")).toBe("grades");
    expect(best("reviews")).toBe("reviews");
  });

  test("professors who are new to a course go last, with their grades from elsewhere", () => {
    const groups = sortRows(rank("CS 4349"), { search: "" }, true);
    const isNew = groups.map((g) => g.match === null);
    expect(isNew).toContain(true);
    expect(isNew).toEqual(isNew.toSorted((a, b) => Number(a) - Number(b)));
    expect(groups.find((g) => g.title === "Dung Huynh")!.elsewhere!.mean).toBeGreaterThan(0);
  });

  test("the best numbers come from professors with enough students", () => {
    const groups = rank("CS 1337");
    const { mean, dfw } = bestOf(groups);
    expect(groups.find((g) => g.stats.mean === mean)!.stats.graded).toBeGreaterThanOrEqual(FEW_STUDENTS);
    expect(groups.filter((g) => g.stats.graded >= FEW_STUDENTS).every((g) => g.dfw! >= dfw!)).toBe(true);
  });
});

describe("the landing page", () => {
  test("its totals are true", () => {
    const courses = db.getBiggestCourses(1_000_000);
    expect(courses.reduce((sum, c) => sum + c.totalStudents, 0)).toBeGreaterThanOrEqual(TOTALS.grades);
    expect(courses.length).toBeGreaterThanOrEqual(TOTALS.courses);
    expect(groupByProfessor(db.getProfessorIndex(), (p) => p).size).toBeGreaterThanOrEqual(TOTALS.professors);
    const years = db.getSectionsByCourse("CS", "1337").map((s) => s.semester.year);
    expect(Math.min(...years)).toBe(TOTALS.since);
  });

  test("its numbers match the results page", () => {
    const { example, popular, outOf100 } = getPitch(db);
    const professors = (code: string) => groupProfessors(db, resolve(code, "course").sections);
    const { sections } = resolve(example!.code, "course");
    expect(example!.stats).toEqual(aggregate(sections));
    expect(example!.a).toBe(measure("a", sections, new Set()));
    expect(popular).toHaveLength(POPULAR_SHOWN);
    for (const item of popular) {
      expect(item.professors).toBe(professors(item.code).filter((g) => g.upcoming).length);
    }
    const sizes = popular.map(({ code }) => aggregate(resolve(code, "course").sections).students);
    expect(popular.map((p) => p.students)).toEqual(sizes);
    expect(sizes).toEqual([...sizes].sort((x, y) => y - x));

    expect(outOf100).toHaveLength(TO_TRY_SHOWN);
    for (const { code, graded, letters } of outOf100) {
      expect(graded).toBe(aggregate(resolve(code, "course").sections).graded);
      expect(letters.reduce((sum, l) => sum + l.count, 0)).toBe(100);
    }
  });
});
