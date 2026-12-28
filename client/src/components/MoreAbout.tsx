import type { Group } from "@/lib/courses";
import type { Missing } from "@/lib/explore";
import { memo, useMemo } from "react";
import { Card, CARD_GRID, type CardItem } from "./CourseCard";
import { Breakdown } from "./explore/Breakdown";
import { OverTime } from "./explore/OverTime";
import { Plot } from "./explore/Plot";
import { YearGrid } from "./explore/YearGrid";

interface MoreAboutProps {
  groups: Group[];
  /** The ones to choose from, when that's only next semester's. */
  focus: Group[] | null;
  missing: Missing;
  /** What each group is. */
  noun: string;
  related: { heading: string; items: CardItem[] };
}

/** The rest of the results page: every other way to look at the grades, and where to go next. */
export const MoreAbout = memo(function MoreAbout({
  groups,
  focus,
  missing,
  noun,
  related,
}: MoreAboutProps) {
  const sections = useMemo(() => groups.flatMap((g) => g.sections), [groups]);
  const graded = groups.filter((g) => g.stats.graded > 0).length;
  // One on its own has nothing to be compared with.
  const focused = focus && focus.filter((g) => g.stats.graded > 0).length > 1 ? focus : null;
  const choices = focused ?? groups;

  return (
    <div className="mt-12 grid grid-cols-1 gap-4 wide:mt-16">
      {graded > 0 && (
        <>
          {graded > 1 && <YearGrid groups={choices} everyone={sections} noun={noun} missing={missing} />}
          <Breakdown groups={choices} everyone={groups} noun={noun} />
          <Plot groups={choices} />
          <OverTime sections={sections} missing={missing} />
        </>
      )}
      {related.items.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-2xl font-bold">{related.heading}</h2>
          <ul className={CARD_GRID}>
            {related.items.map((item) => (
              <Card key={item.key} item={item} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
});
