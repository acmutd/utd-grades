import type { Group } from "@/lib/courses";
import type { Missing } from "@/lib/explore";
import { memo } from "react";
import { Card, CARD_GRID, type CardItem } from "./CourseCard";
import { Explore } from "./explore/Explore";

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
export const MoreAbout = memo(function MoreAbout({ groups, focus, missing, noun, related }: MoreAboutProps) {
  const graded = groups.filter((g) => g.stats.graded > 0).length;
  // One on its own has nothing to be compared with.
  const focused = focus && focus.filter((g) => g.stats.graded > 0).length > 1 ? focus : null;
  const choices = focused ?? groups;

  return (
    <div className="mt-12 grid grid-cols-1 gap-4 wide:mt-16">
      {graded > 0 && <Explore choices={choices} everyone={groups} missing={missing} noun={noun} />}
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
