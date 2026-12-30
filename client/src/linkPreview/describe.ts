import { CORE_AREAS, findCoreArea } from "../lib/core";
import {
  CHART_SETTINGS,
  chartOptions,
  readChartSettings,
  type ChartSettings,
  type ChartType,
  type GradeChartOptions,
} from "../lib/chartOptions";
import { findCompared, hasColors, sortByBest } from "../lib/compare";
import {
  commonTitle,
  courseCode,
  groupCourses,
  groupProfessors,
  groupsOf,
  newestFirst,
  newestSemester,
  pastSemesters,
  type Group,
} from "../lib/courses";
import { instructorName } from "../lib/people";
import { resolveSearch, type Resolution } from "../lib/resolveSearch";
import { combinedStats, type ResultsQuery } from "../lib/resultsQuery";
import { DEFAULT_PRIORITIES, PRIORITIES, rankGroups, type Priority } from "../lib/rank";
import { decodeSettings, encodeSettings, type Settings } from "../lib/share";
import { aggregate, formatGpa, pluralize, semesterIndex, semesterLabel, type Stats } from "../lib/stats";
import type { CourseTotals, Grades, GradesDatabase } from "@utd-grades/db";

/** How a chat app shows a link. */
export interface LinkPreview {
  title: string;
  description: string;
  picture: Picture;
  /** Describes the picture to people who can't see it. */
  alt: string;
}

/** How the graph on the page looks. */
export interface Chart {
  type: ChartType;
  options: GradeChartOptions;
  /** Which of the ones being compared was pressed, to make it stand out. */
  broughtOut: number | null;
}

export type Picture =
  /** For a course, a professor or a section. */
  | {
      kind: "grades";
      name: string;
      subtitle: string;
      /** Which of the course's sections it's about, if it isn't all of them. */
      only: string | null;
      stats: Stats;
      chart: Chart;
      /** Null if the graph doesn't have one. */
      average: Compared | null;
    }
  /** For a comparison, best first. */
  | {
      kind: "compare";
      heading: string;
      subtitle: string;
      compared: Compared[];
      chart: Chart;
      average: Compared;
      /** Whether the average is in the graph too. */
      showsAverage: boolean;
    }
  /** For links to many courses: the ones with the most students. */
  | { kind: "courses"; heading: string; subtitle: string; courses: ListedCourse[] }
  /** The logo, for everything else. */
  | { kind: "site" };

export interface Compared {
  title: string;
  stats: Stats;
}

export interface ListedCourse {
  code: string;
  title: string;
  stats: Stats;
}

const COURSES_LISTED = 5;
const NAMES_IN_TITLE = 3;
const MEANS_LISTED = 5;
/** What a negative limit means in SQLite. */
const NO_LIMIT = -1;
const SITE_ALT = "UTD Grades by ACM Development";

/** The parts of a results page's address that decide its preview. */
export type PreviewQuery = Pick<
  ResultsQuery,
  "search" | "who" | "area" | "pick" | "sectionId" | "compare" | "semester" | "show"
>;

/** Leaves out the rest, so that links with the same preview also share its picture. */
export function previewQuery(query: ResultsQuery): PreviewQuery {
  const { search, who, area, semester, pick, sectionId, compare, show } = query;
  const looks = readLooks(show, compare !== undefined);
  return {
    search,
    ...(who && { who }),
    ...(area && { area }),
    ...(semester && { semester }),
    ...(pick && { pick }),
    ...(sectionId !== undefined && { sectionId }),
    ...(compare && { compare }),
    ...(looks.size > 0 && { show: encodeSettings(looks) }),
  };
}

/** The settings that change the picture, unless they're at their default. */
function readLooks(show: string | undefined, comparing: boolean): Settings {
  const shared = decodeSettings(show ?? "");
  const unused = comparing ? ["letters", "unit"] : ["compareLetters"];
  const looks: Settings = new Map(
    Object.entries(readChartSettings(shared)).filter(
      ([name, value]) => !unused.includes(name) && value !== CHART_SETTINGS[name as keyof ChartSettings][0]
    )
  );
  if (!comparing) return looks;
  const priorities = readPriorities(shared).join(",");
  if (priorities !== DEFAULT_PRIORITIES.join(",")) looks.set("priorities", priorities);
  if (shared.has("line")) looks.set("line", shared.get("line")!);
  return looks;
}

/** Null for links that nothing more specific can be said about. The page's own tags are for those. */
export function describeLink(
  db: GradesDatabase,
  query: PreviewQuery
): LinkPreview | null {
  const { search, who, area } = query;
  const resolution = resolveSearch(db, search, who);
  switch (resolution.kind) {
    case "course":
    case "professor":
      return describeGrades(db, resolution, query);
    case "core":
      return describeCore(db, area);
    case "list": {
      const { subject } = resolution;
      if (!subject) return null;
      return describeCourses(db, db.getBiggestCourses(NO_LIMIT, subject), `${subject} courses`);
    }
    case "none":
      return null;
  }
}

type GradesResolution = Extract<Resolution, { kind: "course" | "professor" }>;

/** For a course or professor, or whatever is open on their page: a comparison, someone's grades or a section. */
function describeGrades(db: GradesDatabase, resolution: GradesResolution, query: PreviewQuery): LinkPreview {
  const { sections, narrowed } = resolution;
  const isCourse = resolution.kind === "course";
  const everyone = isCourse ? groupProfessors(db, sections) : groupCourses(db, sections);
  const semester = pastSemesters(sections).find((label) => label === query.semester) ?? null;
  const groups = semester ? groupsOf(everyone, semester) : everyone;

  const compared = findCompared(groups, query.compare);
  if (compared.length > 1) return describeCompared(db, resolution, groups, compared, semester, query);

  // Someone who was searched for along with the course is open from the start.
  const pick = query.pick ?? (isCourse && !narrowed ? resolution.professor : null);
  const picked =
    compared[0] ??
    (query.sectionId !== undefined
      ? groups.find((g) => g.sectionIds.has(query.sectionId!))
      : groups.find((g) => g.key === pick));
  if (picked) return describePicked(resolution, groups, picked, semester, query);

  const stats = combinedStats(groups);
  const { chart } = readChart(query, stats);
  const from = pluralize(groups.length, isCourse ? "professor" : "course");
  const only =
    isCourse && narrowed
      ? inCommon(semester ? sections.filter((s) => semesterLabel(s.semester) === semester) : sections)
      : semester;
  const name = isCourse ? resolution.code : resolution.name;
  const subtitle = isCourse ? commonTitle(sections) ?? "" : from;
  const title = withOnly(isCourse && subtitle ? `${name}: ${subtitle}` : name, only);

  if (stats.graded === 0) return withoutGrades(title);
  return {
    title,
    description: `${describeMean(stats)}${isCourse && narrowed && only ? "" : ` across ${from}`}.`,
    picture: { kind: "grades", name, subtitle, only, stats, chart, average: null },
    alt: `${describeType(chart)} of the grades for ${name}`,
  };
}

/** How the page shows one graph. */
function readChart({ show }: PreviewQuery, stats: Stats) {
  const settings = readChartSettings(decodeSettings(show ?? ""));
  const options = chartOptions(settings, { comparing: false, hasOthers: stats.other.length > 0 });
  const chart: Chart = { type: settings.type, options, broughtOut: null };
  // Everyone together always has more students, which says nothing.
  return { chart, showsAverage: settings.average === "on" && options.unit === "share" };
}

const describeType = ({ type }: Chart) => (type === "lines" ? "Line chart" : "Bar chart");
const withOnly = (title: string, only: string | null) => `${title}${only ? ` (${only})` : ""}`;
const describeMean = (stats: Stats) => `Mean GPA ${formatGpa(stats.mean)}, from ${pluralize(stats.graded, "grade")}`;
const withoutGrades = (title: string, description = "No letter grades to show."): LinkPreview => ({
  title,
  description,
  picture: { kind: "site" },
  alt: SITE_ALT,
});

/** One professor of a course, or one of the sections they taught. */
function describePicked(
  resolution: GradesResolution,
  groups: Group[],
  picked: Group,
  semester: string | null,
  query: PreviewQuery
): LinkPreview {
  const isCourse = resolution.kind === "course";
  const [person, code, courseTitle] = isCourse
    ? [picked.title, resolution.code, commonTitle(resolution.sections)]
    : [resolution.name, picked.title, picked.subtitle];
  const course = courseTitle ? `${code}: ${courseTitle}` : code;
  const total = combinedStats(groups);
  const usual = { title: averageLabel(isCourse), stats: total };
  const average = isCourse
    ? ` The course average is ${formatGpa(total.mean)}.`
    : ` Across all their courses, it's ${formatGpa(total.mean)}.`;

  const section = picked.sections.find((s) => s.id === query.sectionId);
  if (section) {
    const name = `${code}.${section.section}`;
    const only = semesterLabel(section.semester);
    const title = withOnly(`${name}: ${person}`, only);
    const stats = aggregate([section]);
    if (stats.graded === 0) return withoutGrades(title);
    const { chart, showsAverage } = readChart(query, stats);
    return {
      title,
      description: `${describeMean(stats)}.${average}`,
      picture: { kind: "grades", name, subtitle: person, only, stats, chart, average: showsAverage ? usual : null },
      alt: `${describeType(chart)} of the grades for ${name}`,
    };
  }

  const only = semester ?? (resolution.narrowed ? inCommon(picked.sections, false) : null);
  const title = withOnly(`${code}: ${person}`, only);
  const { stats, elsewhere } = picked;
  const { chart, showsAverage } = readChart(query, stats.graded > 0 ? stats : elsewhere ?? stats);
  if (stats.graded > 0) {
    return {
      title,
      description: `${describeMean(stats)}.${groups.length > 1 ? average : ""}`,
      picture: {
        kind: "grades",
        name: person,
        subtitle: course,
        only,
        stats,
        chart,
        average: showsAverage ? usual : null,
      },
      alt: `${describeType(chart)} of the grades for ${person} in ${code}`,
    };
  }
  if (!elsewhere) return withoutGrades(title, picked.sections.length === 0 ? `New to ${code}.` : undefined);
  return {
    title,
    description: `New to ${code}. ${describeMean(elsewhere)} in their other courses.`,
    picture: {
      kind: "grades",
      name: person,
      subtitle: course,
      only: "Grades from their other courses",
      stats: elsewhere,
      chart,
      average: null,
    },
    alt: `${describeType(chart)} of the grades for ${person} in their other courses`,
  };
}

/** The same people as on the page, in the same order. */
function describeCompared(
  db: GradesDatabase,
  resolution: GradesResolution,
  groups: Group[],
  compared: Group[],
  semester: string | null,
  { show }: PreviewQuery
): LinkPreview {
  const shared = decodeSettings(show ?? "");
  const settings = readChartSettings(shared);
  const isCourse = resolution.kind === "course";
  const missing = new Set(db.getSemestersWithoutWithdrawals().map(semesterIndex));
  const ranked = rankGroups(groups, new Set(readPriorities(shared)), missing);
  const best = newestFirst(
    sortByBest(ranked.filter(({ key }) => compared.some((g) => g.key === key)), isCourse ? "professors" : "courses"),
    newestSemester(groups, db.upcomingSemester)
  );
  const names = best.map((g) => g.title);
  const heading = isCourse ? resolution.code : resolution.name;
  const count = pluralize(best.length, isCourse ? "professor" : "course");
  const pressed = best.findIndex((g) => g.key === shared.get("line"));
  const chart: Chart = {
    type: settings.type,
    options: chartOptions(settings, { comparing: true, hasOthers: best.some(({ stats }) => stats.other.length > 0) }),
    broughtOut: pressed === -1 ? null : pressed,
  };
  // "And 1 more" would take up as much space as the last one.
  const listed = best.length === MEANS_LISTED + 1 ? best : best.slice(0, MEANS_LISTED);
  const means = listed.map(({ title, stats }) => `${title} ${formatGpa(stats.mean)}`);
  if (best.length > listed.length) means.push(`${best.length - listed.length} more`);

  return {
    title: withOnly(`${heading}: ${best.length > NAMES_IN_TITLE ? `${count} compared` : listOf(names)}`, semester),
    description: `Mean GPAs: ${listOf(means)}.`,
    picture: {
      kind: "compare",
      heading,
      subtitle: [isCourse ? commonTitle(resolution.sections) : count, semester].filter(Boolean).join(" · "),
      compared: best.map(({ title, stats }) => ({ title, stats })),
      chart,
      average: { title: averageLabel(isCourse), stats: combinedStats(groups) },
      showsAverage: settings.average === "on",
    },
    alt: `${describeType(chart)} comparing the grades for ${hasColors(best.length) ? listOf(names) : count}`,
  };
}

const averageLabel = (isCourse: boolean) => (isCourse ? "Course average" : "All their courses");
const listOf = (items: string[]) => new Intl.ListFormat("en-US").format(items);

/** What someone cares about decides who comes first when comparing. */
function readPriorities(shared: Settings): Priority[] {
  const chosen = shared.get("priorities")?.split(",") ?? [];
  const known = PRIORITIES.map(({ key }) => key).filter((key) => chosen.includes(key));
  return known.length > 0 ? known : DEFAULT_PRIORITIES;
}

function describeCore(db: GradesDatabase, areaId: string | undefined): LinkPreview | null {
  // Without an area, the link is about all of them, even though the page opens on the first.
  const area = areaId === undefined ? null : findCoreArea(areaId);
  const codes = new Set(area ? area.courses : CORE_AREAS.flatMap((a) => a.courses));
  const courses = db.getBiggestCourses(NO_LIMIT).filter((course) => codes.has(courseCode(course)));
  return area
    ? describeCourses(db, courses, area.name, "Core classes")
    : describeCourses(db, courses, "Core classes");
}

/** @param courses the ones with the most students first */
function describeCourses(
  db: GradesDatabase,
  courses: CourseTotals[],
  heading: string,
  partOf?: string
): LinkPreview | null {
  const graded = courses.map((course) => ({ course, stats: aggregate([course]) })).filter((c) => c.stats.graded > 0);
  if (graded.length === 0) return null;
  const listed = graded.slice(0, COURSES_LISTED).map(({ course, stats }) => ({
    code: courseCode(course),
    title: commonTitle(db.getSectionsByCourse(course.subject, course.catalogNumber)) ?? "",
    stats,
  }));
  const codes = listed.map(({ code }) => code).join(", ");
  return {
    title: partOf ? `${partOf}: ${heading}` : heading,
    description: `Grades for ${pluralize(graded.length, "course")}${graded.length > listed.length ? `, including ${codes}` : `: ${codes}`}.`,
    picture: {
      kind: "courses",
      heading,
      subtitle: [partOf, graded.length > listed.length ? "Most popular" : null].filter(Boolean).join(" · "),
      courses: listed,
    },
    alt: `Mean GPAs: ${listed.map(({ code, stats }) => `${code} ${formatGpa(stats.mean)}`).join(", ")}`,
  };
}

/** What all of the sections share, like "Section 003, Spring 2026". */
function inCommon(sections: Grades[], withProfessor = true): string | null {
  const shared = (describe: (section: Grades) => string) => {
    const values = new Set(sections.map(describe));
    return values.size === 1 ? [...values][0]! : null;
  };
  const parts = [
    shared((s) => `Section ${s.section}`),
    shared((s) => semesterLabel(s.semester)),
    withProfessor ? shared(instructorName) : null,
  ].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(", ") : null;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Swaps the tags in index.html that tell chat apps what to show. */
export function replacePreviewTags(html: string, preview: LinkPreview, imageUrl: string): string {
  const title = escapeHtml(preview.title);
  const description = escapeHtml(preview.description);
  const tags = [
    `<title>${title} - UTD Grades</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta property="og:site_name" content="UTD Grades" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="${IMAGE_SIZE.width}" />`,
    `<meta property="og:image:height" content="${IMAGE_SIZE.height}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(preview.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  return html.replace(/<!-- preview -->.*<!-- \/preview -->/s, () => tags.join("\n    "));
}

/** What chat apps expect. */
export const IMAGE_SIZE = { width: 1200, height: 630 };
