import type { Group } from "./courses";
import { measure, type Missing } from "./grades";

/** What a student can care about when choosing a professor. */
export const PRIORITIES = [
  { key: "grades", label: "High grades", short: "grades", strength: "higher grades" },
  { key: "passing", label: "Few D, F, W", short: "D/F/Ws", strength: "fewer D/F/Ws" },
  { key: "reviews", label: "Good reviews", short: "reviews", strength: "better reviews" },
  { key: "easy", label: "Low difficulty", short: "difficulty", strength: "lower difficulty" },
] as const;
export type Priority = (typeof PRIORITIES)[number]["key"];

/** What everyone starts with. */
export const DEFAULT_PRIORITIES: Priority[] = ["grades", "passing", "reviews"];

/** Below this, one unusual class can decide the numbers. */
export const FEW_STUDENTS = 50;
export const FEW_RATINGS = 10;

export interface RankedGroup extends Group {
  /** Share of letter grades that were an A. */
  a: number | null;
  /** Share who got a D or F, or withdrew. */
  dfw: number | null;
  /** How well it fits the priorities. Only for comparing with others from the same call; null without past grades. */
  match: number | null;
  /** The priorities they're better than average at, from most to least. */
  strengths: Priority[];
}

/**
 * Scores each professor on the chosen priorities, each counting equally. Numbers based on few students or ratings are
 * pulled toward the average, and a missing one counts as average.
 */
export function rankGroups(groups: Group[], priorities: ReadonlySet<Priority>, missing: Missing): RankedGroup[] {
  const measured = groups.map((group) => ({
    ...group,
    a: measure("a", group.sections, missing),
    dfw: measure("dfw", group.sections, missing),
  }));

  const students = (g: Group) => g.stats.graded;
  const ratings = (g: Group) => g.rating?.ratings_count ?? 0;
  const scales: Record<Priority, number[]> = {
    grades: scores(measured, (g) => g.stats.mean, students, FEW_STUDENTS),
    passing: scores(measured, (g) => (g.dfw === null ? null : -g.dfw), students, FEW_STUDENTS),
    reviews: scores(measured, (g) => g.rating?.quality_rating || null, ratings, FEW_RATINGS),
    easy: scores(
      measured,
      (g) => (g.rating?.difficulty_rating ? -g.rating.difficulty_rating : null),
      ratings,
      FEW_RATINGS
    ),
  };

  return measured.map((group, i) => ({
    ...group,
    match:
      group.stats.graded === 0 ? null : [...priorities].reduce((sum, key) => sum + scales[key][i]!, 0),
    strengths: [...priorities]
      .filter((key) => scales[key][i]! > 0)
      .sort((a, b) => scales[b][i]! - scales[a][i]!),
  }));
}

/** Why someone ranks well, like "Better reviews and fewer D/F/Ws than average". Null if nothing stands out. */
export function describeStrengths({ strengths }: Pick<RankedGroup, "strengths">): string | null {
  if (strengths.length === 0) return null;
  const names = strengths.map((key) => PRIORITIES.find((p) => p.key === key)!.strength);
  const list = new Intl.ListFormat("en-US").format(names);
  return `${list[0]!.toUpperCase()}${list.slice(1)} than average`;
}

/** Standard deviations above or below the average, after adding `few` average observations to each. */
function scores<T>(
  items: T[],
  getValue: (item: T) => number | null,
  getWeight: (item: T) => number,
  few: number
): number[] {
  const known = items.flatMap((item) => {
    const value = getValue(item);
    return value === null ? [] : [{ value, weight: getWeight(item) }];
  });
  const total = known.reduce((sum, k) => sum + k.weight, 0);
  if (total === 0) return items.map(() => 0);
  const average = known.reduce((sum, k) => sum + k.value * k.weight, 0) / total;

  const pulled = items.map((item) => {
    const value = getValue(item);
    if (value === null) return 0;
    const weight = getWeight(item);
    return ((value - average) * weight) / (weight + few);
  });
  const spread = Math.sqrt(pulled.reduce((sum, p) => sum + p * p, 0) / known.length);
  return pulled.map((p) => (spread === 0 ? 0 : p / spread));
}

/** One number for each column. */
export interface Best {
  mean: number | null;
  a: number | null;
  dfw: number | null;
  rating: number | null;
}

export type Mark = "better" | "worse";

/** Whether a number is the best one and, if it is, whether it's better or worse than the average. */
export function markBest(
  value: number | null,
  best: number | null,
  average: number | null,
  lowIsGood = false
): Mark | null {
  if (value === null || value !== best) return null;
  if (average === null) return "better";
  return (lowIsGood ? value <= average : value >= average) ? "better" : "worse";
}

/** The average quality on Rate My Professors, counting each rating once. */
export function averageRating(groups: Group[]): number | null {
  const rated = groups.flatMap(({ rating }) => (rating?.quality_rating && rating.ratings_count ? [rating] : []));
  const count = rated.reduce((sum, r) => sum + r.ratings_count!, 0);
  return count === 0 ? null : rated.reduce((sum, r) => sum + r.quality_rating! * r.ratings_count!, 0) / count;
}

/** The best number in each column, among rows with enough behind them to be worth pointing out. */
export function bestOf(groups: RankedGroup[]): Best {
  const solid = groups.filter((g) => g.stats.graded >= FEW_STUDENTS);
  const rated = groups.filter((g) => (g.rating?.ratings_count ?? 0) >= FEW_RATINGS);
  const pick = (values: (number | null | undefined)[], choose: (...all: number[]) => number) => {
    const known = values.filter((v) => typeof v === "number");
    return known.length > 1 ? choose(...known) : null;
  };
  return {
    mean: pick(
      solid.map((g) => g.stats.mean),
      Math.max
    ),
    a: pick(
      solid.map((g) => g.a),
      Math.max
    ),
    dfw: pick(
      solid.map((g) => g.dfw),
      Math.min
    ),
    rating: pick(
      rated.map((g) => g.rating?.quality_rating),
      Math.max
    ),
  };
}
