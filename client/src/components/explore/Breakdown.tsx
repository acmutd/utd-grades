import type { Group } from "@/lib/courses";
import { LETTERS, letterShares, split, type SplitKey } from "@/lib/explore";
import { aggregate, formatGpa, formatPercent, pluralize } from "@/lib/stats";
import { usePreference } from "@/lib/usePreference";
import { motion } from "motion/react";
import { useMemo } from "react";
import { Pager, usePager } from "../ui/pager";
import { Segmented } from "../ui/segmented";
import { View } from "./View";
import { Legend } from "./Legend";

const PER_PAGE = 8;
const DRAWN = { hidden: { clipPath: "inset(0 100% 0 0)" }, shown: { clipPath: "inset(0 0% 0 0)" } };

interface BreakdownProps {
  groups: Group[];
  /** Including the ones that aren't up for choosing. */
  everyone: Group[];
  noun: string;
}

/** Everyone's grades as one bar per professor, season or class size. */
export function Breakdown({ groups, everyone, noun }: BreakdownProps) {
  const [by, setBy] = usePreference<SplitKey>("split-by", ["group", "season", "size"], "group");

  const rows = useMemo(() => {
    const own = split(by === "group" ? groups : everyone, by);
    const total = { key: "", label: `All ${noun}s`, sections: everyone.flatMap((g) => g.sections) };
    const withStats = (own.length > 1 ? [total, ...own] : own).map((slice) => ({
      ...slice,
      stats: aggregate(slice.sections),
      shares: letterShares(slice.sections),
    }));
    // Seasons and sizes have an order of their own.
    return by === "group"
      ? withStats.sort((a, b) => Number(b.key === "") - Number(a.key === "") || b.stats.mean! - a.stats.mean!)
      : withStats;
  }, [groups, everyone, noun, by]);

  // The total stays on top of every page.
  const pinned = rows.filter((row) => row.key === "");
  const { visible, pager } = usePager(
    rows.filter((row) => row.key !== ""),
    PER_PAGE,
    (row) => row.key
  );

  return (
    <View
      heading="Breakdown"
      controls={
        <Segmented
          small
          aria-label="Split by"
          value={by}
          onValueChange={(value) => setBy(value as SplitKey)}
          options={[
            { value: "group", label: noun === "professor" ? "Professor" : "Course" },
            { value: "season", label: "Season" },
            { value: "size", label: "Class size" },
          ]}
        />
      }
    >
      <Legend />
      <ul>
        {[...pinned, ...visible].map(({ key, label, stats, shares }) => (
          <motion.li
            key={key}
            // Each row starts its own bar, so that ones on a later page get drawn too.
            initial="hidden"
            whileInView="shown"
            viewport={{ once: true }}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 py-2 wide:grid-cols-[220px_minmax(0,1fr)_56px]"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{label}</span>
              <span className="block text-sm text-muted">{pluralize(stats.students, "student")}</span>
            </span>
            <span className="text-right text-[17px] font-semibold tabular-nums wide:order-last">
              <span className="sr-only">Mean GPA </span>
              {formatGpa(stats.mean)}
            </span>
            <motion.span
              variants={DRAWN}
              transition={{ duration: 0.6 }}
              className="col-span-2 flex h-8 gap-0.5 overflow-hidden rounded-md wide:col-span-1"
            >
              {LETTERS.filter((letter) => shares[letter.key] > 0).map(({ key: letter, fill }) => (
                <span
                  key={letter}
                  title={`${letter}: ${formatPercent(shares[letter])}`}
                  className="grid min-w-0 place-items-center overflow-hidden text-xs font-semibold"
                  style={{
                    width: `${shares[letter] * 100}%`,
                    background: fill,
                    color: letter === "F" ? "#fff" : "#111",
                  }}
                >
                  <span aria-hidden>{shares[letter] >= 0.09 && formatPercent(shares[letter])}</span>
                  <span className="sr-only">
                    {letter}: {formatPercent(shares[letter])}.{" "}
                  </span>
                </span>
              ))}
            </motion.span>
          </motion.li>
        ))}
      </ul>
      <Pager {...pager} />
    </View>
  );
}
