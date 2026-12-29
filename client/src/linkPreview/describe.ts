import { CORE_AREAS, findCoreArea } from "../lib/core";
import { commonTitle, courseCode, groupCourses, groupProfessors } from "../lib/courses";
import { instructorName } from "../lib/people";
import { resolveSearch, type Resolution } from "../lib/resolveSearch";
import type { ResultsQuery } from "../lib/resultsQuery";
import { aggregate, formatGpa, pluralize, semesterLabel, type Stats } from "../lib/stats";
import type { CourseTotals, Grades, GradesDatabase } from "@utd-grades/db";

/** How a chat app shows a link. */
export interface LinkPreview {
  title: string;
  description: string;
  picture: Picture;
  /** Describes the picture to people who can't see it. */
  alt: string;
}

export type Picture =
  /** For a course or a professor. */
  | {
      kind: "grades";
      name: string;
      subtitle: string;
      /** Which of the course's sections it's about, if it isn't all of them. */
      only: string | null;
      stats: Stats;
    }
  /** For links to many courses: the ones with the most students. */
  | { kind: "courses"; heading: string; subtitle: string; courses: ListedCourse[] }
  /** The logo, for everything else. */
  | { kind: "site" };

export interface ListedCourse {
  code: string;
  title: string;
  stats: Stats;
}

const COURSES_LISTED = 5;
/** What a negative limit means in SQLite. */
const NO_LIMIT = -1;
const SITE_ALT = "UTD Grades by ACM Development";

/** Null for links that nothing more specific can be said about. The page's own tags are for those. */
export function describeLink(
  db: GradesDatabase,
  { search, who, area }: Pick<ResultsQuery, "search" | "who" | "area">
): LinkPreview | null {
  const resolution = resolveSearch(db, search, who);
  switch (resolution.kind) {
    case "course":
    case "professor":
      return describeGrades(db, resolution);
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

function describeGrades(
  db: GradesDatabase,
  resolution: Extract<Resolution, { kind: "course" | "professor" }>
): LinkPreview {
  const { sections } = resolution;
  const stats = aggregate(sections);
  const isCourse = resolution.kind === "course";
  const only = isCourse && resolution.narrowed ? inCommon(sections) : null;
  const from = isCourse
    ? pluralize(groupProfessors(db, sections).length, "professor")
    : pluralize(groupCourses(db, sections).length, "course");
  const name = isCourse ? resolution.code : resolution.name;
  const subtitle = isCourse ? commonTitle(sections) ?? "" : from;
  const title = isCourse ? `${name}${subtitle && `: ${subtitle}`}${only ? ` (${only})` : ""}` : name;

  if (stats.graded === 0) {
    return { title, description: "No letter grades to show.", picture: { kind: "site" }, alt: SITE_ALT };
  }
  const grades = pluralize(stats.graded, "grade");
  return {
    title,
    description: `Mean GPA ${formatGpa(stats.mean)}, from ${grades}${only ? "" : ` across ${from}`}.`,
    picture: { kind: "grades", name, subtitle, only, stats },
    alt: `Bar chart of the grades for ${name}`,
  };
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
function inCommon(sections: Grades[]): string | null {
  const shared = (describe: (section: Grades) => string) => {
    const values = new Set(sections.map(describe));
    return values.size === 1 ? [...values][0]! : null;
  };
  const parts = [
    shared((s) => `Section ${s.section}`),
    shared((s) => semesterLabel(s.semester)),
    shared(instructorName),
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
