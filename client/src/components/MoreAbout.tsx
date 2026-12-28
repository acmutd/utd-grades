import type { Group } from "@/lib/courses";
import type { Missing } from "@/lib/explore";
import { memo } from "react";
import type { CardItem } from "./CourseCard";
import { RelatedLinks } from "./RelatedLinks";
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
      {related.items.length > 0 && <RelatedLinks heading={related.heading} items={related.items} />}
    </div>
  );
});
