import { LETTER_GRADES, type Semester } from "@utd-grades/db";
import type { Group } from "./courses";
import { FEW_STUDENTS, type RankedGroup } from "./rank";
import { aggregate, formatGpa, formatPercent, semesterIndex, semesterLabel } from "./stats";

export const COLORS = 8;
/** With more than this, they'd be too hard to tell apart. */
export const hasColors = (count: number) => count <= COLORS;

/** The least a bar can take up, with the space around it, to still be easy to read. */
const NARROWEST = 13;

/** How many grades go next to each other in the graph, so that everyone's bars fit. */
export function fitGrades(width: number, grades: number, bars: number): { perRow: number; gap: number } {
  const gap = width < 480 ? 10 : 14;
  // Rows are about as long as each other: 5, 3 and 2, 2 and 2 and 1...
  for (let rows = 1; rows < grades; rows++) {
    const perRow = Math.ceil(grades / rows);
    if ((width - gap * (perRow - 1)) / perRow >= bars * NARROWEST) return { perRow, gap };
  }
  return { perRow: 1, gap };
}

/** The ones in a link's list of keys. Without grades, there's nothing to compare. */
export function findCompared<T extends Group>(groups: T[], keys: string | undefined): T[] {
  return [...new Set(keys?.split(","))]
    .map((key) => groups.find((g) => g.key === key && g.stats.graded > 0))
    .filter((g) => g !== undefined);
}

export const isFew = (group: RankedGroup) => group.stats.graded < FEW_STUDENTS;

/**
 * Best first. Professors are ranked like in the list, by what the person cares about, which already counts small samples
 * for less. Courses go by GPA, and the ones with a small sample go last.
 */
export function sortByBest(groups: RankedGroup[], are: "professors" | "courses"): RankedGroup[] {
  return groups.toSorted((a, b) =>
    are === "professors"
      ? (b.match ?? 0) - (a.match ?? 0) || a.title.localeCompare(b.title)
      : Number(isFew(a)) - Number(isFew(b)) || (b.stats.mean ?? 0) - (a.stats.mean ?? 0)
  );
}

/** How much more common an A has to be to point it out. */
const NOTABLE_RATIO = 1.5;
/** For a grade that one gives a lot more than the others: how many students, times and percentage points. */
const UNUSUAL = { count: 10, ratio: 2, points: 0.06 };

/** For how someone's classes changed: how many semesters are recent, out of three a year, and how much has to change. */
const LATELY = { semesters: 3, points: 0.3 };
/** For someone whose classes differ a lot: how many, with how many grades each, and by how much. */
const UNEVEN = { sections: 4, grades: 20, points: 1 };

/** About how many times more common a grade is than usual. The extra keeps it sensible if it's usually never given. */
const surprise = ({ share, usual }: { share: number; usual: number }) => share / (usual + 0.01);

/** A few things that are surprising about these professors, or about one professor's courses. */
export function findStandouts(
  groups: RankedGroup[],
  everyone: RankedGroup[],
  are: "professors" | "courses"
): string[] {
  const facts: string[] = [];
  const solid = groups.filter((g) => !isFew(g));
  const [at, others] =
    are === "professors" ? ["with", "With everyone else"] : ["in", "In their other courses"];

  const byA = solid.filter((g) => g.a !== null).sort((x, y) => y.a! - x.a!);
  const [most, least] = [byA[0], byA.at(-1)];
  if (most && least && least.a! >= 0.01 && most.a! / least.a! >= NOTABLE_RATIO) {
    const times = (most.a! / least.a!).toFixed(1);
    facts.push(
      `An A is ${times} times as common ${at} ${most.title} (${formatPercent(most.a!)}) as ${at} ${
        least.title
      } (${formatPercent(least.a!)}).`
    );
  }

  const total = aggregate(everyone.flatMap((g) => g.sections));
  const unusual = solid
    .flatMap(({ title, stats }) =>
      LETTER_GRADES.map((grade, i) => {
        const rest = total.graded - stats.graded;
        const count = stats.counts[i]!;
        return {
          title,
          grade,
          count,
          share: count / stats.graded,
          usual: rest > 0 ? (total.counts[i]! - count) / rest : 1,
        };
      })
    )
    .filter(
      ({ count, share, usual }) =>
        count >= UNUSUAL.count && share >= usual * UNUSUAL.ratio && share - usual >= UNUSUAL.points
    )
    .sort((x, y) => surprise(y) - surprise(x))[0];
  if (unusual) {
    const { title, grade, share, usual } = unusual;
    const a = /^[AF]/.test(grade) ? "an" : "a";
    facts.push(
      `${formatPercent(share)} got ${a} ${grade} ${at} ${title}. ${others}, it's ${formatPercent(
        usual
      )}.`
    );
  }

  const change = findChange(solid, everyone);
  if (change) {
    const { title, since, now, before } = change;
    facts.push(
      `Since ${since}, the GPA ${at} ${title} is ${formatGpa(now)}. Before that, it was ${formatGpa(before)}.`
    );
  } else {
    const uneven = findUneven(solid);
    if (uneven) {
      const { title, low, high } = uneven;
      facts.push(`Classes ${at} ${title} vary a lot, from a ${formatGpa(low)} GPA to ${formatGpa(high)}.`);
    }
  }
  return facts;
}

/** Whose classes changed the most in the last year with grades. */
function findChange(groups: RankedGroup[], everyone: RankedGroup[]) {
  const semesters = everyone.flatMap((g) => g.sections.map((s) => s.semester));
  const newest = Math.max(...semesters.map(semesterIndex));
  const isRecent = (semester: Semester) => semesterIndex(semester) > newest - LATELY.semesters;
  return groups
    .flatMap(({ title, sections }) => {
      const recent = sections.filter((s) => isRecent(s.semester));
      const [now, before] = [aggregate(recent), aggregate(sections.filter((s) => !isRecent(s.semester)))];
      if (now.graded < FEW_STUDENTS || before.graded < FEW_STUDENTS) return [];
      const first = recent.reduce((a, b) => (semesterIndex(b.semester) < semesterIndex(a.semester) ? b : a));
      return [{ title, since: semesterLabel(first.semester), now: now.mean!, before: before.mean! }];
    })
    .filter(({ now, before }) => Math.abs(now - before) >= LATELY.points)
    .sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))[0];
}

/** Whose classes differ the most from each other. */
function findUneven(groups: RankedGroup[]) {
  return groups
    .flatMap(({ title, sections }) => {
      const means = sections
        .map((s) => aggregate([s]))
        .filter((stats) => stats.graded >= UNEVEN.grades)
        .map((stats) => stats.mean!);
      if (means.length < UNEVEN.sections) return [];
      return [{ title, low: Math.min(...means), high: Math.max(...means) }];
    })
    .filter(({ low, high }) => high - low >= UNEVEN.points)
    .sort((a, b) => b.high - b.low - (a.high - a.low))[0];
}
