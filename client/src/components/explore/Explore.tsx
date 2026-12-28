import type { Group } from "@/lib/courses";
import type { Missing } from "@/lib/explore";
import { usePreference } from "@/lib/usePreference";
import { motion } from "motion/react";
import { Segmented } from "../ui/segmented";
import { Breakdown } from "./Breakdown";
import { OverTime } from "./OverTime";
import { Plot, plotDots } from "./Plot";
import { YearGrid } from "./YearGrid";

const VIEWS = ["years", "grades", "reviews", "time"] as const;
const LABELS = { years: "By year", grades: "Grades", reviews: "Reviews", time: "Trends" };

interface ExploreProps {
  /** The ones to choose from. */
  choices: Group[];
  everyone: Group[];
  missing: Missing;
  noun: string;
}

/** Every other way to look at the grades, one at a time. */
export function Explore({ choices, everyone, missing, noun }: ExploreProps) {
  const [chosen, setChosen] = usePreference("view", VIEWS, "years");
  const sections = everyone.flatMap((g) => g.sections);
  const available = {
    years: everyone.filter((g) => g.stats.graded > 0).length > 1,
    grades: true,
    reviews: plotDots(choices).length > 1,
    time: true,
  };
  const view = available[chosen] ? chosen : "grades";

  return (
    <motion.section
      aria-label="More about the grades"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      className="relative min-w-0 rounded-2xl bg-card px-3.5 py-4.5 wide:p-6.5"
    >
      <div className="mb-4 flex">
        <Segmented
          small
          aria-label="View"
          value={view}
          onValueChange={(value) => setChosen(value as typeof view)}
          options={VIEWS.filter((key) => available[key]).map((key) => ({ value: key, label: LABELS[key] }))}
        />
      </div>
      {view === "years" && <YearGrid groups={choices} everyone={sections} noun={noun} missing={missing} />}
      {view === "grades" && <Breakdown groups={choices} everyone={everyone} noun={noun} />}
      {view === "reviews" && <Plot groups={choices} />}
      {view === "time" && <OverTime sections={sections} missing={missing} />}
    </motion.section>
  );
}
