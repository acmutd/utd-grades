import { GradesDatabase, type Grades } from "@utd-grades/db";
import { COLORS, niceTicks } from "../linkPreview/charts";
import { describeLink, previewQuery, replacePreviewTags } from "../linkPreview/describe";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Curve } from "recharts";
import initSqlJs from "sql.js";
import { beforeAll, describe, expect, test } from "vitest";
import { CORE_AREAS, getCoreCourses } from "./core";
import { findStandouts, fitGrades, hasColors, sortByBest } from "./compare";
import { groupCourses, groupProfessors, groupsOf, newestFirst, newestHeading, newestSemester, pastSemesters, sharedCourses } from "./courses";
import { curve } from "./curve";
import { alignBars, gradeBars, measure } from "./grades";
import { groupByProfessor, ratingDate, ratingTags } from "./people";
import { getPitch, POPULAR_SHOWN, TO_COMPARE_SHOWN, TO_TRY_SHOWN, TOTALS } from "./pitch";
import { FACTS_SHOWN, getRecap } from "./recap";
import {
  averageRating,
  bestOf,
  describeStrengths,
  FEW_STUDENTS,
  markBest,
  rankGroups,
  type Priority,
} from "./rank";
import { decodeSettings, encodeSettings } from "./share";
import { resolveSearch } from "./resolveSearch";
import {
  filterRows,
  parseResultsQuery,
  parseSearchString,
  sortQuery,
  sortValue,
  sortRows,
  stringifySearch,
} from "./resultsQuery";
import { aggregate, semesterIndex, type Stats } from "./stats";
import {
  buildSuggestionIndex,
  SEARCH_EXAMPLES,
  SEARCH_PLACEHOLDER,
  suggest,
  suggestClosest,
  type SuggestionIndex,
} from "./suggest";

let db: GradesDatabase;
let index: SuggestionIndex;

beforeAll(async () => {
  const SQL = await initSqlJs();
  const file = new URL("../../../db/utdgrades.sqlite3", import.meta.url);
  db = new GradesDatabase(new SQL.Database(new Uint8Array(await readFile(file))));
  index = buildSuggestionIndex(db);
});

/** How many professors next semester's file has for a course. Its schedule changes until the semester starts. */
async function countScheduled(code: string) {
  const { season, year } = db.upcomingSemester!;
  const name = `${year % 100}${{ Spring: "s", Summer: "u", Fall: "f" }[season]}`;
  const file = new URL(`../../../raw_data/enhanced_grades_enhanced_grades_${name}.csv`, import.meta.url);
  const [header, ...rows] = (await readFile(file, "utf8")).split("\n").map((line) => line.split(","));
  const id = header!.indexOf("instructor_id");
  const own = rows.filter(([subject, number]) => `${subject} ${number}` === code);
  return new Set(own.map((row) => row[id]).filter(Boolean)).size;
}

/** A big course with someone who's new to it, but has taught others. */
function findNewcomer() {
  const find = (code: string) => groupProfessors(db, resolve(code, "course").sections).find((g) => g.elsewhere);
  const code = db.getBiggestCourses(60).map((c) => `${c.subject} ${c.catalogNumber}`).find(find)!;
  return { code, newcomer: find(code)! };
}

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
    expect(groupCourses(db, professor.sections).map((g) => g.key)).toContain("CS 3345");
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

describe("searching the way students do", () => {
  test.each(["CS-1337", "cs-1337", "CS 1337"])("%j is a course", (search) => {
    expect(resolve(search, "course")).toMatchObject({ code: "CS 1337", narrowed: false });
  });

  test("a dash works before the section too", () => {
    expect(resolve("CS 1337-003", "course").sections).toEqual(resolve("CS 1337.003", "course").sections);
  });

  test.each(["cole, john", "Cole,John"])("%j is a professor", (search) => {
    expect(resolve(search, "professor").name).toBe("John Cole");
  });

  test("apostrophes can be curly", () => {
    expect(resolve("O’Brien", "professor")).toEqual(resolve("O'Brien", "professor"));
  });

  test.each([
    ["ochem", "CHEM 2323"],
    ["orgo 2", "CHEM 2325"],
    ["comp sci", "CS 1337"],
    ["computer science 2", "CS 2336"],
    ["diffeq", "MATH 2420"],
    ["calc", "MATH 2413"],
    ["calc 2", "MATH 2414"],
    ["Calculus III", "MATH 2415"],
    ["physics 1", "PHYS 2325"],
    ["physics ii", "PHYS 2326"],
    ["chem 2", "CHEM 1312"],
    ["psych", "PSY 2301"],
    ["intro to psych", "PSY 2301"],
    ["math 2", "MATH 2413"],
  ])("%j has %s first", (search, code) => {
    expect(resolve(search, "list").courses[0]!.code).toBe(code);
    expect(suggest(index, search)[0]!.label).toBe(code);
  });

  test("every course in a list has sections", () => {
    for (const { sections } of resolve("calculus iii", "list").courses) {
      expect(sections.length).toBeGreaterThan(0);
    }
  });

  test.each([
    ["goverment", "GOVT 2306"],
    ["jon cole", "John Cole"],
    ["data strctures", "CS 3345"],
    ["machien learning", "CS 4375"],
    ["obrien", "Daniel M O'Brien"],
  ])("%j finds nothing, but %s is close", (search, label) => {
    expect(resolveSearch(db, search).kind).toBe("none");
    expect(suggestClosest(index, search)[0]!.label).toBe(label);
  });

  test("doesn't guess course numbers, or when nothing is close", () => {
    for (const search of ["", "CS 9999", "asdfgh", "zzzzqqq", "CS 1337 Fall 2025"]) {
      expect(suggestClosest(index, search)).toEqual([]);
    }
  });
});

describe("core classes", () => {
  test.each(["Core", " core ", "core classes", "Core Curriculum"])("%j lists them", (search) => {
    expect(resolveSearch(db, search).kind).toBe("core");
  });

  test("other searches with the word still work", () => {
    expect(resolveSearch(db, "comets to the core").kind).not.toBe("core");
  });

  test("nearly all of them have grades, biggest first", () => {
    // Fails if the catalog's list is updated with typos, or subjects are renamed in the data.
    const missing = CORE_AREAS.flatMap((area) => {
      const found = getCoreCourses(db, area);
      const students = found.map(({ sections }) => aggregate(sections).students);
      expect(students).toEqual(students.toSorted((a, b) => b - a));
      return area.courses.filter((code) => !found.some((course) => course.code === code));
    });
    expect(missing).toEqual(["SPAU 2301", "LIT 1331"]);
    const all = CORE_AREAS.flatMap((area) => area.courses);
    expect(new Set(all).size).toBe(all.length);
  });

  test("the area is kept in the URL", () => {
    expect(parseResultsQuery({ search: "Core", area: "050" })).toEqual({ search: "Core", area: "050" });
    expect(parseResultsQuery({ search: "Core", area: "051" })).toEqual({ search: "Core" });
  });
});

describe("stats", () => {
  // Worked out separately from the raw CSVs, with classes listed under several subjects combined.
  test.each([
    { code: "CS 3345", mean: 3.2, median: "B+", students: 9991, sections: 179, professors: 23 },
    { code: "MATH 2413", mean: 2.33, median: "B-", students: 13400, sections: 324, professors: 36 },
  ])("$code matches the raw data", async (expected) => {
    const groups = groupProfessors(db, resolve(expected.code, "course").sections);
    const sections = groups.flatMap((g) => g.sections);
    const stats = aggregate(sections);
    expect(sections.length).toBe(expected.sections);
    expect(stats.mean).toBeCloseTo(expected.mean, 2);
    expect(stats.median).toBe(expected.median);
    expect(stats.students).toBe(expected.students);
    expect(groups.length).toBe(expected.professors);
    expect(groups.filter((g) => g.upcoming).length).toBe(await countScheduled(expected.code));
  });

  test("one section matches the database's own stats", () => {
    for (const section of resolve("CS 3345", "course").sections.filter((s) => s.totalStudents > 0)) {
      const stats = aggregate([section]);
      expect(stats.students).toBe(section.totalStudents);
      expect(stats.median).toBe(section.stats.median);
      if (section.stats.mean !== null) expect(stats.mean).toBeCloseTo(section.stats.mean, 10);
    }
  });
});

describe("classes listed under several subjects", () => {
  test("count for both courses", () => {
    const { sections } = resolve("SE 3345", "course");
    expect(sharedCourses(sections)[0]).toBe("CS 3345");
    expect(sharedCourses(resolve("GOVT 2306", "course").sections)).toEqual([]);
    const bereg = groupProfessors(db, resolve("CS 3345", "course").sections).find((g) => g.title === "Sergey Bereg")!;
    expect(bereg.stats.students).toBe(64);
  });

  test("count once for their professor", () => {
    const { sections } = resolve("Sergey Bereg", "professor");
    expect(new Set(sections.map((s) => s.classId)).size).toBe(sections.length);
    const courses = groupCourses(db, sections);
    expect(courses.map((c) => c.key)).toContain("CS 3345");
    expect(courses.map((c) => c.key)).not.toContain("SE 3345");
    expect(courses.find((c) => c.key === "CS 3345")!.stats.students).toBe(64);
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

  test("goes back to the usual sort for ones that are gone", () => {
    expect(sortValue({ search: "", sortField: "recent" }, true)).toBe("match");
    expect(sortValue({ search: "", sortField: "match" })).toBe("a");
    expect(sortQuery("match", true)).toEqual({ sortField: undefined, sortDirection: undefined });
    expect(sortQuery("mean-ASC", true)).toEqual({ sortField: "mean", sortDirection: "ASC" });
  });
});

describe("past semesters", () => {
  test("only have the grades from then", () => {
    const { sections } = resolve("CS 3345", "course");
    const semesters = pastSemesters(sections);
    expect(semesters[0]).toBe("Spring 2026");
    const all = groupProfessors(db, sections);
    const total = (groups: typeof all) => groups.reduce((sum, g) => sum + g.stats.students, 0);
    const each = semesters.map((semester) => groupsOf(all, semester));
    expect(each.every((groups) => groups.length > 0)).toBe(true);
    expect(each.reduce((sum, groups) => sum + total(groups), 0)).toBe(total(all));
    expect(new Set(each[0]!.flatMap((g) => g.sections.map((s) => s.semester.year)))).toEqual(new Set([2026]));
  });

  test("are in the URL", () => {
    const url = "?search=CS+3345&semester=Spring+2026";
    const query = parseResultsQuery(parseSearchString(url));
    expect(query).toEqual({ search: "CS 3345", semester: "Spring 2026" });
    expect(stringifySearch(query)).toBe(url);
    expect(parseResultsQuery({ search: "CS 3345", semester: "soon", view: "sections" })).toEqual({ search: "CS 3345" });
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

describe("grades", () => {
  const none = new Set<number>();
  const load = () => groupProfessors(db, resolve("CS 1337", "course").sections);

  test("bars add up, however they're condensed", () => {
    const stats = aggregate(load().flatMap((g) => g.sections));
    const options = { whole: false, running: false, others: false };
    const total = (o: typeof options) => gradeBars(stats, o).reduce((sum, bar) => sum + bar.count, 0);
    expect(total(options)).toBe(stats.graded);
    expect(total({ ...options, whole: true })).toBe(stats.graded);
    expect(total({ ...options, others: true })).toBe(stats.students);
    expect(gradeBars(stats, { ...options, running: true }).at(-1)).toMatchObject({ key: "F", share: 1 });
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
    expect(measure("dfw", spring2019, missing)).toBeNull();
    expect(measure("a", spring2019, missing)).not.toBeNull();
    expect(measure("dfw", sections, missing)!).toBeGreaterThan(measure("dfw", sections, none)!);
  });

  test("there's nothing to measure without sections", () => {
    expect(measure("a", [], none)).toBeNull();
    expect(measure("dfw", [], none)).toBeNull();
  });

  test("tags are split up and tidied", () => {
    const rating = load().find((g) => g.rating)!.rating!;
    expect(ratingTags({ ...rating, tags: "Test heavy, Amazing lectures ,EXTRA CREDIT" })).toEqual([
      "Test heavy",
      "Amazing lectures",
      "Extra credit",
    ]);
    expect(ratingTags({ ...rating, tags: null })).toEqual([]);
    expect(ratingTags(null)).toEqual([]);
    expect(ratingDate({ ...rating, last_updated: "2025-03-14T23:13:28.900646" })).toBe("March 2025");
    expect(ratingDate({ ...rating, last_updated: null })).toBeNull();
  });
});

describe("rankGroups", () => {
  const priorities = new Set<Priority>(["grades", "passing", "reviews"]);
  const rank = (search: string) => rankGroups(groupProfessors(db, resolve(search, "course").sections), priorities, new Set());
  const make = (graded: number, a: number, quality: number | null = null) => {
    const base = rank("CS 1337").find((g) => g.rating)!;
    const rating = quality && { ...base.rating!, quality_rating: quality, ratings_count: 100 };
    const counts = aggregate([]).counts.with(0, graded * a).with(-1, graded * (1 - a));
    return { ...base, rating: rating || null, stats: { ...aggregate([]), graded, counts } };
  };

  test("a few lucky students don't beat a long record", () => {
    const [tiny, proven] = rankGroups([make(10, 0.7), make(1000, 0.6), make(1000, 0.2)], priorities, new Set());
    expect(proven!.match!).toBeGreaterThan(tiny!.match!);
  });

  test("more A's and better reviews both help", () => {
    const [low, high] = rankGroups([make(1000, 0.2), make(1000, 0.6)], priorities, new Set());
    expect(high!.match!).toBeGreaterThan(low!.match!);
    const [bad, good] = rankGroups([make(1000, 0.4, 2), make(1000, 0.4, 4.5)], priorities, new Set());
    expect(good!.match!).toBeGreaterThan(bad!.match!);
  });

  test("only the chosen priorities count", () => {
    const pair = [make(1000, 0.6, 2), make(1000, 0.2, 4.5)];
    const best = (priority: Priority) => {
      const [a, b] = rankGroups(pair, new Set([priority]), new Set());
      return a!.match! > b!.match! ? "grades" : "reviews";
    };
    expect(best("grades")).toBe("grades");
    expect(best("reviews")).toBe("reviews");
  });

  test("says what someone is better than average at, out of what was chosen", () => {
    const pair = [make(1000, 0.6, 2), make(1000, 0.2, 4.5)];
    const strengths = (chosen: Priority[]) => rankGroups(pair, new Set(chosen), new Set()).map(describeStrengths);
    expect(strengths(["grades", "reviews"])).toEqual(["More A's than average", "Better reviews than average"]);
    expect(strengths(["reviews"])).toEqual([null, "Better reviews than average"]);
    expect(describeStrengths({ strengths: ["reviews", "passing"] })).toBe(
      "Better reviews and fewer D/F/Ws than average"
    );
  });

  test("professors who are new to a course go last, with their grades from elsewhere", () => {
    const { code, newcomer } = findNewcomer();
    const groups = sortRows(rank(code), { search: "" }, true);
    const isNew = groups.map((g) => g.match === null);
    expect(isNew).toContain(true);
    expect(isNew).toEqual(isNew.toSorted((a, b) => Number(a) - Number(b)));
    expect(groups.find((g) => g.key === newcomer.key)!.elsewhere!.mean).toBeGreaterThan(0);
  });

  test("the best number is only marked as good if it beats the average", () => {
    expect(markBest(3.2, 3.2, 2.9)).toBe("better");
    expect(markBest(2.7, 2.7, 2.9)).toBe("worse");
    expect(markBest(2.6, 2.7, 2.9)).toBeNull();
    expect(markBest(null, null, 2.9)).toBeNull();
    // Fewer D/F/Ws are better.
    expect(markBest(0.1, 0.1, 0.2, true)).toBe("better");
    expect(markBest(0.3, 0.3, 0.2, true)).toBe("worse");
  });

  test("the average rating counts every rating once", () => {
    const rated = (quality: number, count: number) => {
      const group = make(100, 0.4, quality);
      return { ...group, rating: { ...group.rating!, ratings_count: count } };
    };
    expect(averageRating([rated(5, 1), rated(2, 3), make(100, 0.4)])).toBe(2.75);
    expect(averageRating([make(100, 0.4)])).toBeNull();
  });

  test("the best numbers come from professors with enough students", () => {
    const groups = rank("CS 1337");
    const { mean, dfw } = bestOf(groups);
    expect(groups.find((g) => g.stats.mean === mean)!.stats.graded).toBeGreaterThanOrEqual(FEW_STUDENTS);
    expect(groups.filter((g) => g.stats.graded >= FEW_STUDENTS).every((g) => g.dfw! >= dfw!)).toBe(true);
  });
});

describe("shared links", () => {
  test("have the same settings when they're opened", () => {
    const settings = new Map([
      ["compare", "lines"],
      ["priorities", "grades,reviews"],
      ["grade", "A+"],
      ["line", "john q. o-brien"],
    ]);
    const text = encodeSettings(settings);
    const url = new URL(`https://utdgrades.com/results?${new URLSearchParams({ search: "CS 1337", show: text })}`);
    expect(decodeSettings(url.searchParams.get("show")!)).toEqual(settings);
    expect(parseResultsQuery(parseSearchString(url.search))).toEqual({ search: "CS 1337", show: text });
  });

  test("work without settings, or when they're cut off", () => {
    expect(encodeSettings(new Map())).toBe("default");
    expect(decodeSettings("default").size).toBe(0);
    expect(decodeSettings("compare-lines.grade-A%2")).toEqual(new Map([["compare", "lines"]]));
  });
});

describe("comparing", () => {
  test("puts whoever teaches in the newest semester first", () => {
    const groups = groupProfessors(db, resolve("CS 1337", "course").sections);
    const newest = newestSemester(groups, db.upcomingSemester)!;
    expect(newest.upcoming).toBe(true);
    const sorted = newestFirst(groups, newest);
    const count = groups.filter((g) => g.upcoming).length;
    expect(count).toBeGreaterThan(0);
    expect(sorted.slice(0, count)).toEqual(groups.filter((g) => g.upcoming));
    expect(sorted.slice(count)).toEqual(groups.filter((g) => !g.upcoming));
    expect(sorted.map((g, i) => newestHeading(sorted, g, sorted[i - 1], newest)).filter(Boolean)).toEqual([
      "Teaching Spring 2027",
      "Everyone else",
    ]);
    // Without a schedule, it's the last semester with grades.
    const past = newestSemester(groups, null)!;
    expect(past).toEqual({ semester: { season: "Spring", year: 2026 }, upcoming: false });
    expect(newestFirst(groups, past)[0]!.sections[0]!.semester).toEqual(past.semester);
  });

  test("everyone has the same bars, also for what only some have", () => {
    const all = groupProfessors(db, resolve("CS 1337", "course").sections).filter((g) => g.stats.graded > 0);
    const bars = all.map((g) => gradeBars(g.stats, { whole: true, running: false, others: true }));
    expect(new Set(bars.map((own) => own.length)).size).toBeGreaterThan(1);
    const aligned = alignBars(bars);
    const keys = aligned.map((own) => own.map(({ key }) => key).join());
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^A,B,C,D,F,W,/);
    const total = (own: typeof bars) => own.flat().reduce((sum, { count }) => sum + count, 0);
    expect(total(aligned)).toBe(total(bars));
    // The average doesn't add any that no one has.
    const onlyLetters = bars[0]!.slice(0, 5);
    expect(alignBars([onlyLetters], [bars[1]!]).map((own) => own.length)).toEqual([5, 5]);
  });

  test("the graph always has room for everyone", () => {
    const perRow = (width: number, bars: number) => fitGrades(width, 5, bars).perRow;
    expect([2, 6, 7, 8, 12, 13, 19, 30].map((bars) => perRow(524, bars))).toEqual([5, 5, 5, 3, 3, 2, 2, 1]);
    // A phone
    expect([2, 4, 6, 8, 12, 30].map((bars) => perRow(358, bars))).toEqual([5, 5, 3, 3, 2, 1]);
  });

  test("ranks everyone, best first", () => {
    const groups = groupProfessors(db, resolve("CS 1337", "course").sections);
    const ranked = rankGroups(groups, new Set<Priority>(["grades", "passing", "reviews"]), new Set()).filter((g) => g.stats.graded > 0);
    const sorted = sortByBest(ranked, "professors");
    expect(sorted).toHaveLength(ranked.length);
    expect(sorted.map((g) => g.match)).toEqual(ranked.map((g) => g.match!).toSorted((a, b) => b - a));
  });

  const ranked = (search: string) =>
    rankGroups(groupProfessors(db, resolve(search, "course").sections), new Set<Priority>(["grades"]), new Set());
  const named = (groups: ReturnType<typeof ranked>, ...names: string[]) =>
    names.map((name) => groups.find((g) => g.title.endsWith(name))!);

  test("points out what's unusual, but not from a few students", () => {
    const everyone = ranked("CS 1337");
    const facts = findStandouts(named(everyone, "McMahan", "Willson", "Karrah"), everyone, "professors");
    expect(facts[0]).toBe("An A is 3.4 times as common with Timothy McMahan (69%) as with Shyam Karrah (20%).");
    expect(facts[1]).toMatch(/^18% got a C- with James Willson\. With everyone else, it's \d%\.$/);
    // Nearly everyone got an A, but there are only 41 of them.
    const few = findStandouts(named(everyone, "Uribe", "McMahan"), everyone, "professors");
    expect(few.join()).not.toContain("Uribe");
  });

  test("points out who changed lately, or else whose classes differ the most", () => {
    const everyone = ranked("CS 1337");
    const [srinivasan] = named(everyone, "Srinivasan");
    const isRecent = ({ semester }: Grades) => semesterIndex(semester) >= semesterIndex({ season: "Summer", year: 2025 });
    const mean = (recent: boolean) =>
      aggregate(srinivasan!.sections.filter((s) => isRecent(s) === recent)).mean!.toFixed(2);
    expect(findStandouts(named(everyone, "Srinivasan", "Dollinger"), everyone, "professors").at(-1)).toBe(
      `Since Spring 2026, the GPA with Srimathi Srinivasan is ${mean(true)}. Before that, it was ${mean(false)}.`
    );
    expect(findStandouts(named(everyone, "Jason W Smith", "Dollinger"), everyone, "professors").at(-1)).toMatch(
      /^Classes with Jason W Smith vary a lot, from a \d\.\d\d GPA to \d\.\d\d\.$/
    );
  });
});

describe("link previews", () => {
  const readPage = () => readFile(new URL("../../index.html", import.meta.url), "utf8");
  const preview = (search: string, area?: string) => describeLink(db, { search, ...(area && { area }) });
  function picture<K extends string>(kind: K, search: string, area?: string) {
    const found = preview(search, area)!.picture;
    if (found.kind !== kind) throw new Error(`${search}: expected ${kind}, got ${found.kind}`);
    return found as Extract<typeof found, { kind: K }>;
  }

  test("show the same numbers as the results page", () => {
    const { sections } = resolve("CS 1337", "course");
    expect(preview("cs1337")!.title).toBe("CS 1337: Computer Science I");
    expect(picture("grades", "cs1337").stats).toEqual(aggregate(sections));
    expect(preview("cs1337")!.description).toContain(`${groupProfessors(db, sections).length} professors`);
    expect(preview("Jason Smith")!.title).toBe("Jason Smith");
  });

  test("say which sections they're about", () => {
    expect(picture("grades", "CS 3345 Fall 2023").only).toBe("Fall 2023");
    expect(picture("grades", "CS 1337.003 Spring 2026").only).toMatch(/^Section 003, Spring 2026, /);
    expect(picture("grades", "CS 3345").only).toBeNull();
  });

  describe("for what's open on the page", () => {
    const open = (address: string) => describeLink(db, previewQuery(parseResultsQuery(parseSearchString(address))))!;
    const professors = () => groupProfessors(db, resolve("CS 1337", "course").sections);
    const graded = () => professors().filter((g) => g.stats.graded > 0);

    test("compare the same professors, in the same order", () => {
      const three = graded().slice(0, 3);
      const link = (groups: { key: string }[]) => `search=CS 1337&compare=${groups.map((g) => g.key).join(",")}`;
      const { title, description, picture } = open(link(three));
      if (picture.kind !== "compare") throw new Error(picture.kind);
      const missing = new Set(db.getSemestersWithoutWithdrawals().map(semesterIndex));
      const ranked = rankGroups(professors(), new Set<Priority>(["grades", "passing", "reviews"]), missing);
      const best = newestFirst(
        sortByBest(ranked.filter((g) => three.some(({ key }) => key === g.key)), "professors"),
        newestSemester(ranked, db.upcomingSemester)
      );
      expect(picture.compared).toEqual(best.map(({ title, stats }) => ({ title, stats })));
      for (const { title: name } of three) {
        expect(title).toContain(name);
        expect(description).toContain(name);
      }
      // The order they were ticked in doesn't matter.
      expect(open(link(three.toReversed()))).toEqual(open(link(three)));

      const many = open(link(graded()));
      expect(many.title).toBe(`CS 1337: ${graded().length} professors compared`);
      expect(many.picture.kind === "compare" && many.picture.compared).toHaveLength(graded().length);
      // With one, there's nothing to compare.
      expect(open(link(three.slice(0, 1)))).toEqual(open(`search=CS 1337&pick=${three[0]!.key}`));
    });

    test("show one professor, or one section", () => {
      const [first] = graded();
      const theirs = open(`search=CS 1337&pick=${first!.key}`);
      expect(theirs.title).toBe(`CS 1337: ${first!.title}`);
      expect(theirs.picture).toMatchObject({ kind: "grades", name: first!.title, stats: first!.stats });
      // It's the same from the professor's page.
      expect(open(`search=${first!.title}&who=${first!.key}&pick=CS 1337`).picture).toEqual({
        ...theirs.picture,
        average: { title: "All their courses", stats: expect.anything() as Stats },
      });

      const section = first!.sections.find((s) => aggregate([s]).graded > 0)!;
      const { season, year } = section.semester;
      const one = open(`search=CS 1337&sectionId=${section.id}`);
      expect(one.title).toBe(`CS 1337.${section.section}: ${first!.title} (${season} ${year})`);
      expect(one.picture).toMatchObject({ kind: "grades", stats: aggregate([section]) });
    });

    test("only count the semester that's chosen", () => {
      const then = groupsOf(professors(), "Spring 2026");
      const { title, picture } = open("search=CS 1337&semester=Spring 2026");
      expect(title).toBe("CS 1337: Computer Science I (Spring 2026)");
      expect(picture).toMatchObject({ stats: aggregate(then.flatMap((g) => g.sections)), only: "Spring 2026" });
      const [first] = then.filter((g) => g.stats.graded > 0);
      expect(open(`search=CS 1337&semester=Spring 2026&pick=${first!.key}`).picture).toMatchObject({
        stats: first!.stats,
        only: "Spring 2026",
      });
      expect(open("search=CS 1337&semester=Spring 1950")).toEqual(open("search=CS 1337"));
    });

    test("say when someone's new", () => {
      const { code, newcomer: isNew } = findNewcomer();
      const { description, picture } = open(`search=${code}&pick=${isNew.key}`);
      expect(description).toMatch(new RegExp(`^New to ${code}\\. Mean GPA .* in their other courses\\.$`));
      expect(picture).toMatchObject({ stats: isNew.elsewhere });
    });

    test("have the same graph as the page", () => {
      const key = graded()[0]!.key;
      const chart = (address: string) => {
        const { picture } = open(`search=CS 1337&${address}`);
        if (picture.kind !== "grades" && picture.kind !== "compare") throw new Error(picture.kind);
        return picture;
      };
      const plain = { whole: false, unit: "share", running: false, others: false };
      expect(chart("show=default").chart).toEqual({ type: "bars", options: plain, broughtOut: null });
      expect(chart("show=letters-whole.type-lines.unit-count").chart).toMatchObject({
        type: "lines",
        options: { ...plain, whole: true, unit: "count" },
      });
      // Withdrawals can't be in a line, or add up.
      expect(chart("show=others-on").chart.options.others).toBe(true);
      expect(chart("show=others-on.type-lines").chart.options.others).toBe(false);
      expect(chart("show=others-on.running-on").chart.options).toEqual({ ...plain, running: true });
      expect(chart("show=type-dots").chart.type).toBe("bars");

      // The average can be hidden, and never goes with numbers of students.
      expect(chart(`pick=${key}&show=default`).average?.title).toBe("Course average");
      expect(chart(`pick=${key}&show=average-off`).average).toBeNull();
      expect(chart(`pick=${key}&show=unit-count`).average).toBeNull();

      const compare = `compare=${graded().slice(0, 3).map((g) => g.key).join(",")}`;
      expect(chart(`${compare}&show=letters-all.unit-count`).chart.options).toEqual({ ...plain, whole: true });
      expect(chart(`${compare}&show=compareLetters-all`).chart.options.whole).toBe(false);
      const pressed = chart(`${compare}&show=line-${key}`);
      if (pressed.kind !== "compare") throw new Error(pressed.kind);
      expect(pressed.compared[pressed.chart.broughtOut!]!.title).toBe(graded()[0]!.title);
    });

    test("share a picture when it would be the same", () => {
      const query = (address: string) => stringifySearch(previewQuery(parseResultsQuery(parseSearchString(address))));
      expect(query("search=CS 1337&nextSem=1&show=page-1.type-bars")).toBe("?search=CS+1337");
      expect(query("search=CS 1337&show=priorities-easy.type-lines")).toBe("?search=CS+1337&show=type-lines");
      expect(query("search=CS 1337&compare=a,b&show=letters-whole.line-a.priorities-easy.unit-count")).toBe(
        "?search=CS+1337&compare=a%2Cb&show=priorities-easy.line-a"
      );
    });

    test("use the site's colors", async () => {
      const styles = await readFile(new URL("../styles.css", import.meta.url), "utf8");
      const color = (name: string) => styles.match(new RegExp(`--${name}: (#\\w+)`))![1];
      for (const name of ["fg", "muted", "field", "average"] as const) expect(COLORS[name]).toBe(color(name));
      expect(COLORS.series).toEqual(COLORS.series.map((_, i) => color(`series-${i + 1}`)));
      expect(hasColors(COLORS.series.length)).toBe(true);
      expect(hasColors(COLORS.series.length + 1)).toBe(false);
    });

    test("have the site's numbers next to lines", () => {
      const percent = (highest: number) => niceTicks(highest, true).map((tick) => Math.round(tick * 100));
      expect(percent(0.189)).toEqual([0, 5, 10, 15, 20]);
      expect(percent(0.254)).toEqual([0, 7, 13, 20, 26]);
      expect(percent(0.451)).toEqual([0, 15, 30, 45, 60]);
      expect(percent(1)).toEqual([0, 25, 50, 75, 100]);
      expect(niceTicks(93, false)).toEqual([0, 25, 50, 75, 100]);
      expect(niceTicks(3, false)).toEqual([0, 1, 2, 3, 4]);
    });

    test("have the site's curves", () => {
      const points: [number, number][] = [[0, 50], [10, 5], [20, 5], [30, 40], [40, 38], [50, 90]];
      const site = renderToStaticMarkup(
        createElement(Curve, { type: "monotone", layout: "horizontal", points: points.map(([x, y]) => ({ x, y })) })
      );
      const numbers = (path: string) => path.match(/-?[\d.]+/g)!.map(Number);
      const theirs = numbers(site.match(/ d="([^"]+)"/)![1]!);
      const ours = numbers(curve(points));
      expect(ours).toHaveLength(theirs.length);
      ours.forEach((number, i) => expect(number).toBeCloseTo(theirs[i]!, 2));
    });
  });

  test("list a subject's biggest courses", () => {
    expect(preview("cs")!.title).toBe("CS courses");
    const { courses } = picture("courses", "cs");
    expect(courses.map((c) => c.code)).toEqual(
      db.getBiggestCourses(courses.length, "CS").map((c) => `CS ${c.catalogNumber}`)
    );
    for (const { code, stats } of courses) expect(stats).toEqual(aggregate(resolve(code, "course").sections));
  });

  test("list core classes, all of them or one area's", () => {
    expect(preview("Core")!.title).toBe("Core classes");
    expect(preview("Core", "050")!.title).toBe("Core classes: Creative Arts");
    for (const area of CORE_AREAS) {
      const { courses } = picture("courses", "Core", area.id);
      const onPage = getCoreCourses(db, area).map((c) => c.code);
      expect(courses.map((c) => c.code)).toEqual(onPage.slice(0, courses.length));
    }
  });

  test("are the page's own for everything else", () => {
    for (const search of ["", "zzzzqqq", "calculus", "Smith"]) expect(preview(search)).toBeNull();
    expect(preview("UNIV 1010")).toMatchObject({ picture: { kind: "site" } });
    expect(preview("UNIV 1010")!.title).toMatch(/^UNIV 1010: /);
  });

  test("replace the page's own tags, and escape everything", async () => {
    const page = await readPage();
    const own = page.match(/(property|name)="(og|twitter):[^"]+"/g)!;
    expect(new Set(own).size).toBe(own.length);

    const odd = { ...preview("CS 1337")!, title: `"$&<script>` };
    const html = replacePreviewTags(page, odd, "https://example.com/api/og?search=a&who=b");
    expect(html.match(/(property|name)="(og|twitter):[^"]+"/g)).toEqual(own);
    expect(html.match(/<title>.*<\/title>/g)).toEqual(["<title>&quot;$&amp;&lt;script&gt; - UTD Grades</title>"]);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html).toContain('property="og:image" content="https://example.com/api/og?search=a&amp;who=b"');
    expect(html).toContain('<div id="root"></div>');
  });
});

describe("the semester recap", () => {
  test("is about the latest fall or spring with grades", () => {
    const { semester, summary, facts } = getRecap(db)!;
    expect(semester).toEqual({ season: "Spring", year: 2026 });
    // Worked out separately, straight from the database.
    expect(summary).toBe("107,486 grades, with a mean GPA of 3.30, the same as Spring 2025.");
    expect(facts).toHaveLength(FACTS_SHOWN);
    expect(facts.map((f) => [f.label, f.value, f.course?.code])).toEqual([
      ["Highest GPA", "3.96", "CHEM 2233"],
      ["Lowest GPA", "1.86", "MATH 2413"],
      ["Most improved", "+0.46", "ECON 2301"],
      ["Most popular", "1,531", "GOVT 2306"],
      ["Most dropped", "10%", "CHEM 1311"],
      ["A+ grades", "1 in 6", undefined],
    ]);
  });

  test("matches the pages it links to, and doesn't single out a professor", () => {
    const { semester, facts } = getRecap(db)!;
    for (const { label, value, course } of facts) {
      if (!course) continue;
      const { code, narrowed, sections } = resolve(course.search, "course");
      expect({ code, narrowed }).toEqual({ code: course.code, narrowed: true });
      expect(sections.every((s) => semesterIndex(s.semester) === semesterIndex(semester))).toBe(true);
      expect(groupProfessors(db, sections).length).toBeGreaterThan(1);
      const stats = aggregate(sections);
      if (label.endsWith("GPA")) expect(stats.mean!.toFixed(2)).toBe(value);
      if (label === "Most popular") expect(stats.students.toLocaleString("en-US")).toBe(value);
    }
  });
});

describe("the landing page", () => {
  test("its totals are true", () => {
    const courses = db.getBiggestCourses(1_000_000);
    // Counted by professor, since a class can be listed under several courses.
    const grades = db.getProfessorIndex().reduce((sum, p) => sum + p.students, 0);
    expect(grades).toBeGreaterThanOrEqual(TOTALS.grades);
    expect(courses.length).toBeGreaterThanOrEqual(TOTALS.courses);
    expect(groupByProfessor(db.getProfessorIndex(), (p) => p).size).toBeGreaterThanOrEqual(TOTALS.professors);
    const years = db.getSectionsByCourse("CS", "1337").map((s) => s.semester.year);
    expect(Math.min(...years)).toBe(TOTALS.since);
  });

  test("its numbers match the results page", () => {
    const { example, popular, sameClass, outOf100 } = getPitch(db);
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

    expect(sameClass).toHaveLength(TO_COMPARE_SHOWN);
    for (const { code, upcoming, professors: shown, timesA } of sameClass) {
      const all = professors(code);
      const own = shown.map(({ key }) => all.find((g) => g.key === key)!);
      expect(shown.length).toBeGreaterThanOrEqual(3);
      expect(own.every((g) => g.stats.graded >= 100 && (!upcoming || g.upcoming))).toBe(true);
      expect(shown.map((p) => p.mean)).toEqual(own.map((g) => g.stats.mean));
      const shareOfA = shown.map((p) => p.shares[0]!.share);
      expect(timesA).toBeCloseTo(Math.max(...shareOfA) / Math.min(...shareOfA), 5);
    }

    expect(outOf100).toHaveLength(TO_TRY_SHOWN);
    for (const { code, graded, letters } of outOf100) {
      expect(graded).toBe(aggregate(resolve(code, "course").sections).graded);
      expect(letters.reduce((sum, l) => sum + l.count, 0)).toBe(100);
    }
  });
});
