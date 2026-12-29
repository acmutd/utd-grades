import { tokenizeSearch, type GradesDatabase } from "@utd-grades/db";
import { groupByProfessor } from "./people";
import { groupBy } from "./groupBy";
import { countTypos, findSeries, rankCourse, readSearch, titleWords } from "./searchTerms";

export interface Suggestion {
  kind: "course" | "professor";
  label: string;
  detail: string;
  /** What to search for when it's picked. */
  search: string;
  /** Tells apart professors who share a name. */
  who?: string;
}

interface Entry extends Suggestion {
  /** Lowercase words that a search token can match the start of. */
  words: string[];
  /** Matches when the search starts with it, ignoring spaces. */
  code: string;
  students: number;
}

/** Shown in an empty search bar. */
export const SEARCH_PLACEHOLDER = "CS 1337 Spring 2026 Smith";

/** One of everything the search understands. */
export const SEARCH_EXAMPLES = [
  { search: "CS 1337", what: "Course" },
  { search: "Computer Science I", what: "Course name" },
  { search: "Jason Smith", what: "Professor" },
  { search: "CS 1337.003", what: "Section" },
  { search: "CS 1337 Spring 2026", what: "Semester" },
  { search: "CS 1337.003 Spring 2026 Jason Smith", what: "All together" },
];

const MAX_COURSES = 5;
const MAX_TOTAL = 7;
const MAX_CLOSEST = 5;

export type SuggestionIndex = Entry[];

export function buildSuggestionIndex(db: GradesDatabase): SuggestionIndex {
  const byCode = groupBy(db.getCourseIndex(), (c) => `${c.subject} ${c.catalogNumber}`);
  const courses = [...byCode].map(([code, titles]): Entry => {
    titles.sort((a, b) => b.sections - a.sections);
    const title = titles[0]!.courseName?.split(/\s+-\s+/)[0] ?? "";
    return {
      kind: "course",
      label: code,
      detail: title,
      search: code,
      words: [code, ...titles.map((t) => t.courseName ?? "")].flatMap(titleWords),
      code: code.replace(" ", "").toLowerCase(),
      students: titles.reduce((sum, t) => sum + t.students, 0),
    };
  });

  const professors = [...groupByProfessor(db.getProfessorIndex(), (p) => p)].map(([key, names]): Entry => {
    names.sort((a, b) => b.sections - a.sections);
    const name = names[0]!.name;
    return {
      kind: "professor",
      label: name,
      detail: "Professor",
      search: name,
      who: key,
      words: names.flatMap((n) => n.name.toLowerCase().split(/\s+/)),
      code: name.replace(/\s/g, "").toLowerCase(),
      students: names.reduce((sum, n) => sum + n.students, 0),
    };
  });

  return [...courses, ...professors].sort((a, b) => b.students - a.students);
}

const indexes = new WeakMap<GradesDatabase, SuggestionIndex>();

/** The index is only built once, since several parts of a page use it. */
export function getSuggestionIndex(db: GradesDatabase): SuggestionIndex {
  let index = indexes.get(db);
  if (!index) indexes.set(db, (index = buildSuggestionIndex(db)));
  return index;
}

export function suggest(index: SuggestionIndex, search: string): Suggestion[] {
  const read = readSearch(search);
  const tokens = tokenizeSearch(read);
  if (tokens.length === 0) return [];
  const compact = read.replace(/\s/g, "");
  const series = findSeries(read);

  const isSubject = index.some((e) => e.kind === "course" && e.words[0] === tokens[0]);
  const subject = isSubject ? tokens[0]!.toUpperCase() : null;
  const rank = (e: Entry) =>
    e.kind === "course" ? rankCourse(e.label, [e.detail], read, subject) : e.code.startsWith(compact) ? 3 : 5;
  // The index is sorted by size, and sorting keeps that order, so bigger courses come first within each rank.
  const ranked = index
    .filter((e) => series.includes(e.label) || tokens.every((t) => e.words.some((w) => w.startsWith(t))))
    .map((entry) => ({ entry, rank: rank(entry) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry);

  const professors = ranked.filter((e) => e.kind === "professor");
  const courses = ranked
    .filter((e) => e.kind === "course")
    .slice(0, Math.max(MAX_COURSES, MAX_TOTAL - professors.length));
  const shown = new Set([...courses, ...professors.slice(0, MAX_TOTAL - courses.length)]);
  return ranked.filter((e) => shown.has(e));
}

/** For a search that finds nothing: what it would find with the fewest typos fixed. */
export function suggestClosest(index: SuggestionIndex, search: string): Suggestion[] {
  const tokens = tokenizeSearch(readSearch(search)).filter((token) => token !== "-");
  if (tokens.length === 0) return [];
  // The same words are in many titles and names.
  const known = tokens.map(() => new Map<string, number | null>());
  const typosIn = (token: string, i: number, entry: Entry) => {
    let fewest = Infinity;
    for (const word of entry.words) {
      let typos = known[i]!.get(word);
      if (typos === undefined) known[i]!.set(word, (typos = countTypos(token, word)));
      if (typos !== null && typos < fewest) fewest = typos;
    }
    return fewest;
  };
  const found = index
    .map((entry) => ({ entry, typos: tokens.reduce((sum, token, i) => sum + typosIn(token, i, entry), 0) }))
    .filter(({ typos }) => typos < Infinity);
  const fewest = Math.min(...found.map(({ typos }) => typos));
  return found
    .filter(({ typos }) => typos === fewest)
    .slice(0, MAX_CLOSEST)
    .map(({ entry }) => entry);
}
