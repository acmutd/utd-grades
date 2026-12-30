import { LETTER_GRADES } from "@utd-grades/db";
import { FEW_RATINGS, FEW_STUDENTS, type RankedGroup } from "./rank";
import { aggregate, formatPercent } from "./stats";

/** Their rating, if there are enough to mean something. */
function reviewed({ rating }: RankedGroup) {
  return rating?.quality_rating && (rating.ratings_count ?? 0) >= FEW_RATINGS ? rating : null;
}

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

const ordinals = new Intl.PluralRules("en-US", { type: "ordinal" });
const SUFFIXES: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };

/** Like "highest", "2nd highest" or "lowest". */
export function describePlace(place: number, total: number, high: string, low: string): string {
  if (place === 1) return high;
  if (place === total) return low;
  return `${place}${SUFFIXES[ordinals.select(place)] ?? "th"} ${high}`;
}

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
        `Out of these ${rated.length}, ${group.title} has the ${describePlace(
          gpa,
          rated.length,
          "highest",
          "lowest"
        )} GPA but the ${describePlace(reviews, rated.length, "best", "worst")} reviews.`
      );
    }
  }
  return facts;
}
