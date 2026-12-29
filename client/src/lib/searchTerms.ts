import { tokenizeSearch } from "@utd-grades/db";

/** What students call things, for words that aren't the start of what the data calls them. */
const NICKNAMES: [RegExp, string][] = [
  [/\b(ochem|orgo|o chem)\b/g, "organic chemistry"],
  [/\bstats\b/g, "statistics"],
  [/\bcomp ?sci\b/g, "computer science"],
  [/\bpoli ?sci\b/g, "political science"],
  [/\bpre[ -]calc/g, "precalc"],
  [/\bdiff ?eqs?\b/g, "differential equations"],
  [/\blinalg\b/g, "linear algebra"],
  [/\bdsa\b/g, "data structures"],
];

/** Courses whose titles don't say which part of a series they are. */
const SERIES: Record<string, string[]> = {
  "calculus 1": ["MATH 2413", "MATH 2417"],
  "calculus 2": ["MATH 2414", "MATH 2419"],
  "calculus 3": ["MATH 2415", "MATH 2451"],
  "physics 1": ["PHYS 2325", "PHYS 1301"],
  "physics 2": ["PHYS 2326", "PHYS 1302"],
};

const NUMERALS: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4" };

/** The search in lowercase, in the data's words and punctuation. */
export function readSearch(search: string): string {
  let read = search
    .toLowerCase()
    .replace(/[‘’`]/g, "'") // phones type curly ones
    .replace(/,/g, " ") // Cole, John
    .replace(/([a-z])-(?=\d)/g, "$1 ") // CS-1337
    .replace(/\b(\d[\dv]\d{2})-(?=\w)/g, "$1.") // 1337-003
    .replace(/\s+/g, " ")
    .trim();
  for (const [nickname, meaning] of NICKNAMES) read = read.replace(nickname, meaning);
  return read;
}

/** The courses meant by a search like "calc 2", if it's one of those. */
export function findSeries(read: string): string[] {
  const [, name, part] = /^(calc|calculus|physics) ?(\w+)$/.exec(read) ?? [];
  if (!name || !part) return [];
  return SERIES[`${name === "calc" ? "calculus" : name} ${NUMERALS[part] ?? part}`] ?? [];
}

/** A title's words, with the II in Computer Science II as 2. */
export function titleWords(title: string): string[] {
  return title
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => NUMERALS[word] ?? word);
}

/**
 * Sorts courses by how likely they're what was searched for, lowest first. Many tie, and then the biggest should win.
 * @param subject the one the search starts with, if it does, like CS in "cs machine learning"
 */
export function rankCourse(code: string, titles: string[], read: string, subject: string | null): number {
  const series = findSeries(read);
  if (series.includes(code)) return series.indexOf(code) - series.length;
  if (subject && !code.startsWith(`${subject} `)) return 6;
  const isCode = code.replace(" ", "").toLowerCase().startsWith(read.replace(/\s/g, ""));
  if (tokenizeSearch(read).length === 1) {
    // One word is in too many titles to say much, unless it's all of one.
    if (titles.some((title) => title.toLowerCase() === read)) return 0;
    return isCode ? 3 : 5;
  }
  const fit = Math.min(...titles.map((title) => rankTitle(title, read)));
  if (fit <= 2) return fit;
  if (isCode) return 3;
  return fit === 3 ? 4 : 5;
}

/**
 * How well a title fits a search. Words can be cut short, so "intro to psych" fits Introduction to Psychology.
 * 1: the title starts with it. 2: it's in the title. 3: its words are, but not together. 4: no.
 */
function rankTitle(title: string, read: string): number {
  const words = titleWords(title);
  const wanted = tokenizeSearch(read).map((token) => NUMERALS[token] ?? token);
  const fits = (word: string | undefined, token: string) =>
    /^\d$/.test(token) ? word === token : !!word?.startsWith(token);
  const fitsAt = (start: number) => wanted.every((token, i) => fits(words[start + i], token));
  if (fitsAt(0)) return 1;
  if (words.some((_, start) => fitsAt(start))) return 2;
  return wanted.every((token) => words.some((word) => fits(word, token))) ? 3 : 4;
}

/**
 * How many typos away a word is from what was typed, or null if it's too far to be what they meant. The start of a
 * longer word counts too, since they may not have finished typing it.
 */
export function countTypos(typed: string, word: string): number | null {
  if (word.startsWith(typed)) return 0;
  // Too short or too exact to guess, like CS or 1337.
  if (typed.length < 3 || /\d/.test(typed)) return null;
  // The first letter is rarely the wrong one.
  const sameStart = typed[0] === word[0];
  if (!sameStart && typed.length < 6) return null;
  let typos = editDistance(typed, word);
  if (typed.length >= 5) {
    for (let length = typed.length - 1; length <= typed.length + 1; length++) {
      // Slightly worse than a whole word.
      if (length < word.length) typos = Math.min(typos, editDistance(typed, word.slice(0, length)) + 0.25);
    }
  }
  if (Math.floor(typos) > (typed.length < 8 ? 1 : 2)) return null;
  return sameStart ? typos : typos + 0.5;
}

/** Letters to add, remove, change or swap with the next one to get from one word to the other. */
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return Infinity;
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      }
      row.push(best);
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}
