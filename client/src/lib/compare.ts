import { LETTER_GRADES, type Grades, type Semester } from "@utd-grades/db";
import { measure, type Missing } from "./grades";
import { groupBy } from "./groupBy";
import { FEW_RATINGS, FEW_STUDENTS, type RankedGroup } from "./rank";
import {
  aggregate,
  formatCount,
  formatGpa,
  formatPercent,
  semesterIndex,
  typicalClassSize,
} from "./stats";

export type MetricKey = "gpa" | "a" | "dfw" | "rating" | "difficulty" | "again" | "size" | "grades";

export interface Metric {
  key: MetricKey;
  label: string;
  get: (group: RankedGroup) => number | null;
  format: (value: number) => string;
}

/** What professors or courses can be plotted by. */
export const METRICS: readonly Metric[] = [
  { key: "gpa", label: "GPA", get: (g) => g.stats.mean, format: formatGpa },
  { key: "a", label: "A's", get: (g) => g.a, format: formatPercent },
  { key: "dfw", label: "D/F/W", get: (g) => g.dfw, format: formatPercent },
  {
    key: "rating",
    label: "Reviews",
    get: (g) => reviewed(g)?.quality_rating ?? null,
    format: oneDecimal,
  },
  {
    key: "difficulty",
    label: "Difficulty",
    get: (g) => reviewed(g)?.difficulty_rating ?? null,
    format: oneDecimal,
  },
  {
    key: "again",
    label: "Would take again",
    get: (g) => {
      // -1 means there aren't enough ratings to say
      const percent = reviewed(g)?.would_take_again ?? -1;
      return percent < 0 ? null : percent / 100;
    },
    format: formatPercent,
  },
  {
    key: "size",
    label: "Class size",
    get: (g) => typicalClassSize(g.sections),
    format: formatCount,
  },
  { key: "grades", label: "Grades given", get: (g) => g.stats.graded, format: formatCount },
];

function oneDecimal(value: number) {
  return value.toFixed(1);
}

/** Their rating, if there are enough to mean something. */
function reviewed({ rating }: RankedGroup) {
  return rating?.quality_rating && (rating.ratings_count ?? 0) >= FEW_RATINGS ? rating : null;
}

export const isFew = (group: RankedGroup) => group.stats.graded < FEW_STUDENTS;

/** About five round numbers that everything fits between, like 2.5, 3, 3.5 and 4. */
export function roundTicks(values: number[]): number[] {
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const rough = (max - min || Math.abs(max) || 1) / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = size * [1, 2, 5, 10].find((times) => times * size >= rough * 0.999)!;
  const first = Math.floor(min / step + 1e-9);
  // At least one step, for when they're all the same.
  const last = Math.max(first + 1, Math.ceil(max / step - 1e-9));
  // Rounded, or 3 * 0.1 would be 0.30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12))
  );
}

/** Fewer than this many pairs can line up by chance. */
const ENOUGH_PAIRS = 8;

/** How closely two things go together, from -1 to 1. Null if there's too little to tell. */
export function correlate(pairs: [number, number][]): number | null {
  if (pairs.length < ENOUGH_PAIRS) return null;
  const average = (i: 0 | 1) => pairs.reduce((sum, pair) => sum + pair[i], 0) / pairs.length;
  const [x, y] = [average(0), average(1)];
  let [xy, xx, yy] = [0, 0, 0];
  for (const [a, b] of pairs) {
    xy += (a - x) * (b - y);
    xx += (a - x) ** 2;
    yy += (b - y) ** 2;
  }
  return xx === 0 || yy === 0 ? null : xy / Math.sqrt(xx * yy);
}

/** The same in words. */
export function describeCorrelation(r: number): string {
  const strength = Math.abs(r);
  if (strength < 0.2) return "No real link";
  const size = strength < 0.4 ? "Weak link" : strength < 0.7 ? "Clear link" : "Strong link";
  return `${size}: ${r > 0 ? "they go up together" : "when one goes up, the other goes down"}`;
}

export const TIME_METRICS = ["gpa", "a", "dfw"] as const;
export type TimeMetric = typeof TIME_METRICS[number];

/** Fewer grades than this in one semester would make the lines jump around. */
const ENOUGH_IN_SEMESTER = 10;

export interface TimePoint {
  semester: Semester;
  /** Position on the timeline. */
  at: number;
  /** One for each group, in order. Null for semesters without enough grades. */
  values: (number | null)[];
  average: number | null;
}

/** Everyone's numbers for each semester that at least one of the groups has them in, and everyone's average. */
export function overTime(
  groups: Pick<RankedGroup, "sections">[],
  everyone: Pick<RankedGroup, "sections">[],
  metric: TimeMetric,
  missing: Missing
): TimePoint[] {
  function read(sections: Grades[]): number | null {
    const stats = aggregate(sections);
    if (stats.graded < ENOUGH_IN_SEMESTER) return null;
    return metric === "gpa" ? stats.mean : measure(metric, sections, missing);
  }
  const bySemester = (sections: Grades[]) => groupBy(sections, (s) => semesterIndex(s.semester));
  const own = groups.map((g) => bySemester(g.sections));
  const all = bySemester(everyone.flatMap((g) => g.sections));
  return [...all]
    .map(([at, sections]) => ({
      semester: sections[0]!.semester,
      at,
      values: own.map((semesters) => read(semesters.get(at) ?? [])),
      average: read(sections),
    }))
    .filter(({ values }) => values.some((value) => value !== null))
    .sort((a, b) => a.at - b.at);
}

/** How much more common an A has to be to point it out. */
const NOTABLE_RATIO = 1.5;
/** For a grade that one gives a lot more than the others: how many students, times and percentage points. */
const UNUSUAL = { count: 10, ratio: 2, points: 0.06 };

const ORDINALS = ["", "", "2nd ", "3rd "];
const nth = (n: number) => ORDINALS[n] ?? `${n}th `;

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

  const rated = solid.filter((g) => reviewed(g) && g.stats.mean !== null);
  if (rated.length >= 3) {
    const place = (group: RankedGroup, get: (g: RankedGroup) => number) =>
      1 + rated.filter((g) => get(g) > get(group)).length;
    const [odd] = rated
      .map((group) => ({
        group,
        gpa: place(group, (g) => g.stats.mean!),
        reviews: place(group, (g) => g.rating!.quality_rating!),
      }))
      .sort((x, y) => Math.abs(y.gpa - y.reviews) - Math.abs(x.gpa - x.reviews));
    if (Math.abs(odd!.gpa - odd!.reviews) >= Math.max(2, rated.length / 2)) {
      const { group, gpa, reviews } = odd!;
      facts.push(
        `Out of these ${rated.length}, ${group.title} has the ${nth(gpa)}highest GPA but the ${nth(
          reviews
        )}best reviews.`
      );
    }
  }
  return facts;
}
