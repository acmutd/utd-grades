import { LETTER_GRADES } from "@utd-grades/db";
import type { Grades, LetterGrade } from "@utd-grades/db";
import { CORE_AREAS } from "./core";
import type { Group } from "./courses";
import { aggregate, semesterIndex } from "./stats";

/**
 * The results page's URL. The names of the sort, filter and section parameters predate this version of the app, so
 * links people have already shared keep working.
 */
export interface ResultsQuery {
  search: string;
  /** A professor's key, for telling apart people who share a name. */
  who?: string;
  /** The selected row: a professor's key or a course code. */
  pick?: string;
  sectionId?: number;
  /** Keys of the rows being compared, separated by commas. */
  compare?: string;
  /** Lists every section, instead of grouping them. */
  view?: "sections";
  sortField?: string;
  sortDirection?: "ASC";
  filterField?: "mean" | "median";
  filterMinValue?: number;
  /** "1" shows only next semester's rows, "0" shows all. Left out, it depends on whether there are any. */
  nextSem?: "0" | "1";
  /** Which part of the core curriculum to list, when searching for core classes. */
  area?: string;
  /** Everything else about how the page looks, so that its link shows the same thing. See share.ts. */
  show?: string;
}

export function parseResultsQuery(query: Record<string, unknown>): ResultsQuery {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" && value !== "" ? value : undefined;
  };
  const sectionId = Number(text("sectionId") ?? NaN);
  const filterField = text("filterField");
  const filterMinValue = Number(text("filterMinValue") ?? NaN);
  const nextSem = text("nextSem");

  const result: ResultsQuery = { search: text("search") ?? "" };
  if (text("who")) result.who = text("who")!;
  if (text("pick")) result.pick = text("pick")!;
  if (Number.isInteger(sectionId)) result.sectionId = sectionId;
  if (text("compare")) result.compare = text("compare")!;
  if (text("view") === "sections") result.view = "sections";
  if (SORT_FIELDS.has(text("sortField") ?? "")) result.sortField = text("sortField")!;
  if (text("sortDirection") === "ASC") result.sortDirection = "ASC";
  if ((filterField === "mean" || filterField === "median") && Number.isFinite(filterMinValue)) {
    result.filterField = filterField;
    result.filterMinValue = filterMinValue;
  }
  if (nextSem === "0" || nextSem === "1") result.nextSem = nextSem;
  if (CORE_AREAS.some((area) => area.id === text("area"))) result.area = text("area")!;
  if (text("show")) result.show = text("show")!;
  return result;
}

// Values are kept as plain text (search=1337, not search="1337") to match existing links.
export function parseSearchString(search: string): Record<string, unknown> {
  return Object.fromEntries(new URLSearchParams(search));
}

export function stringifySearch(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query) as [string, string | number | undefined][]) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Anything that can be sorted and filtered: a professor, a course or a section. */
interface Row {
  title: string;
  stats: { mean: number | null; median: LetterGrade | null; students: number };
  rating?: { quality_rating: number | null; difficulty_rating: number | null } | null;
  a?: number | null;
  dfw?: number | null;
  match?: number | null;
  recency?: number;
}

export interface SectionRow extends Row {
  section: Grades;
}

export function sectionRow(section: Grades): SectionRow {
  return {
    title: section.section,
    stats: { ...section.stats, students: section.totalStudents },
    recency: semesterIndex(section.semester),
    section,
  };
}

/** Position from F = 0 to A+ = 12, so that A+ and A stay distinct even though both are worth 4.0. */
function medianRank({ stats: { median } }: Row): number | null {
  return median === null ? null : LETTER_GRADES.length - 1 - LETTER_GRADES.indexOf(median);
}

const SORT_VALUES: Record<string, (row: Row) => number | null> = {
  match: (g) => g.match ?? null,
  mean: (g) => g.stats.mean,
  a: (g) => g.a ?? null,
  // Fewer is better, and so is easier.
  dfw: (g) => (typeof g.dfw === "number" ? -g.dfw : null),
  easy: (g) => (g.rating?.difficulty_rating ? -g.rating.difficulty_rating : null),
  median: medianRank,
  rating: (g) => g.rating?.quality_rating || null,
  students: (g) => g.stats.students,
  recent: (g) => g.recency ?? null,
  name: () => null, // ties are broken by name
};
const SORT_FIELDS = new Set(Object.keys(SORT_VALUES));

export interface SortOption {
  value: string;
  label: string;
}

const SORT_OPTIONS: SortOption[] = [
  { value: "match", label: "Best match" },
  { value: "recent", label: "Newest first" },
  { value: "mean", label: "Highest GPA" },
  { value: "mean-ASC", label: "Lowest GPA" },
  { value: "a", label: "Most A's" },
  { value: "dfw", label: "Fewest D, F, W" },
  { value: "median", label: "Highest median" },
  { value: "median-ASC", label: "Lowest median" },
  { value: "rating", label: "Best rated" },
  { value: "easy", label: "Lowest difficulty" },
  { value: "students", label: "Most students" },
  { value: "name", label: "Name" },
];

/** `ranked` is for lists of professors to choose from, which can be sorted by how well they match. */
export function sortOptions({ view }: ResultsQuery, hasRatings: boolean, ranked = false): SortOption[] {
  const hidden =
    view === "sections"
      ? ["match", "a", "dfw", "rating", "easy", "name"]
      : ["recent", ...(ranked ? [] : ["match"]), ...(hasRatings ? [] : ["rating", "easy"])];
  return SORT_OPTIONS.filter((o) => !hidden.includes(o.value));
}

const defaultSort = ({ view }: ResultsQuery, ranked: boolean) =>
  view === "sections" ? "recent" : ranked ? "match" : "mean";

/** The chosen sort, or the default if the view doesn't have it. */
export function sortValue(query: ResultsQuery, ranked = false): string {
  const { sortField, sortDirection } = query;
  const options = sortOptions(query, true, ranked).map((o) => o.value);
  const value = `${sortField}${sortDirection ? `-${sortDirection}` : ""}`;
  return [value, sortField].find((v) => v !== undefined && options.includes(v)) ?? defaultSort(query, ranked);
}

export function sortQuery(
  value: string,
  query: ResultsQuery,
  ranked = false
): Pick<ResultsQuery, "sortField" | "sortDirection"> {
  const [field, direction] = value.split("-");
  return {
    sortField: value === defaultSort(query, ranked) ? undefined : field,
    sortDirection: direction ? "ASC" : undefined,
  };
}

/** "F or higher" would filter nothing, so it's left out. */
export const MEDIAN_FILTERS = LETTER_GRADES.filter((grade) => grade !== "F").map((grade) => ({
  value: String(LETTER_GRADES.length - 1 - LETTER_GRADES.indexOf(grade)),
  label: `${grade} or higher`,
}));

export function sortRows<T extends Row>(groups: T[], query: ResultsQuery, ranked = false): T[] {
  const [field, direction] = sortValue(query, ranked).split("-");
  const getValue = SORT_VALUES[field!]!;
  const sign = direction === "ASC" ? 1 : -1;
  return groups.toSorted((a, b) => {
    const x = getValue(a);
    const y = getValue(b);
    // Rows without a value go last whichever way the rest are sorted.
    if (x === null || y === null) {
      return Number(x === null) - Number(y === null) || a.title.localeCompare(b.title);
    }
    return (x - y) * sign || a.title.localeCompare(b.title);
  });
}

export function filterRows<T extends Row>(groups: T[], { filterField, filterMinValue }: ResultsQuery): T[] {
  if (!filterField || filterMinValue === undefined) return groups;
  const getValue = SORT_VALUES[filterField]!;
  return groups.filter((g) => (getValue(g) ?? -1) >= filterMinValue);
}

/** Combined stats for everything on the page. */
export function combinedStats(groups: Group[]) {
  return aggregate(groups.flatMap((g) => g.sections));
}
