import { findStandouts, sortByBest } from "@/lib/compare";
import { newestFirst, type Newest } from "@/lib/courses";
import type { Best, RankedGroup } from "@/lib/rank";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import { usePreference, useSharedState } from "@/lib/usePreference";
import { ratingDate, ratingTags } from "@/lib/people";
import {
  aggregate,
  formatCount,
  formatPercent,
  typicalClassSize,
  type Stats,
} from "@/lib/stats";
import type { Grades, RMPInstructor } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ExternalLink, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useChartType } from "./charts/chartType";
import { ChartHeading } from "./charts/ChartHeading";
import { COLUMNS_LABEL, CompareColumns } from "./charts/CompareColumns";
import { GradeChart, useGradeChartOptions, type GradeChartOptions } from "./charts/GradeChart";
import { chartLabel, GradeLines } from "./charts/GradeLines";
import { CompareTable } from "./CompareTable";
import { ShareButton } from "./ShareButton";
import { StatRow, statItems, type StatItem } from "./StatRow";
import { IconButton } from "./ui/icon-button";
import { OptionRow, Options } from "./ui/options";
import { Segmented } from "./ui/segmented";

interface PanelProps {
  title: string;
  /** For when the title is already on the page, right above. */
  titleHidden?: boolean;
  subtitle?: string;
  /** Where to find everything about this professor or course. */
  more?: { label: string; query: { search: string; who?: string } } | undefined;
  /** Settings for what's inside. */
  options?: ReactNode;
  onClose?: (() => void) | undefined;
  /** What to go back to, on phones. On wide screens it's still there, in the list. */
  back?: { label: string; onClick: () => void } | undefined;
  children: ReactNode;
}

/** The title and close button stay in view. Both the sheet that phones have and the space next to the list scroll. */
function Panel({ title, titleHidden = false, subtitle, more, options, onClose, back, children }: PanelProps) {
  return (
    <section aria-label={title} className="rounded-2xl bg-card px-4 pt-5 wide:p-6.5">
      <div
        className={
          titleHidden
            ? "sr-only"
            : "sticky top-0 z-10 -mx-4 -mt-5 mb-2 flex items-start justify-between gap-3 bg-card px-4 pt-5 pb-2 wide:-mx-6.5 wide:-mt-6.5 wide:mb-2.5 wide:px-6.5 wide:pt-6.5"
        }
      >
        <div key={title} className="min-w-0 animate-[fade-in_300ms]">
          {back && (
            <button
              type="button"
              onClick={back.onClick}
              className="-mt-1 -ml-1.5 flex min-h-9 items-center gap-0.5 text-[15px] text-link wide:hidden"
            >
              <ChevronLeft className="size-5" aria-hidden />
              {back.label}
            </button>
          )}
          <h2 className="text-[22px] leading-tight font-bold wide:text-[27px]">{title}</h2>
          {subtitle && <p className="text-muted">{subtitle}</p>}
          {more && (
            <Link
              to="/results"
              search={more.query}
              className="inline-flex min-h-8 items-center text-[15px] text-link underline underline-offset-4"
            >
              {more.label}
            </Link>
          )}
        </div>
        <div className="flex gap-2">
          {!titleHidden && options}
          {/* It covers the one next to the page's title on phones. */}
          {!titleHidden && <ShareButton />}
          {onClose && (
            <IconButton aria-label="Close details" onClick={onClose}>
              <X className="size-4.5" aria-hidden />
            </IconButton>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

interface DetailPanelProps extends Omit<PanelProps, "children"> {
  stats: Stats;
  sections: Grades[];
  rating: RMPInstructor | null;
  /** Replaces the usual stats. */
  items?: StatItem[] | undefined;
  elsewhere?: Stats | null;
  /** What to compare the grades with, as another line. */
  average?: { label: string; stats: Stats };
  /** Whether it's about one professor, so a missing rating is worth pointing out. */
  ofProfessor?: boolean;
  /** Left out for a whole course or professor, whose stats are already in the page header. */
  showStats: boolean;
  /** Below everything else. */
  children?: ReactNode;
}

export function DetailPanel({
  stats,
  sections,
  rating,
  items = statItems(stats),
  elsewhere,
  average,
  ofProfessor,
  showStats,
  children,
  ...panel
}: DetailPanelProps) {
  const { type, atTop, atChart } = useChartType();
  const { options, button } = useGradeChartOptions((elsewhere ?? stats).other.length > 0, type);
  const buttons = (
    <>
      {atTop}
      {button}
    </>
  );
  return (
    <Panel {...panel} options={stats.graded > 0 || elsewhere ? buttons : null}>
      {!showStats && stats.graded > 0 && (
        <div className="mb-5 flex items-start justify-between gap-3">
          <StatRow items={overviewItems(stats, sections)} className="max-wide:flex-1" />
          {panel.titleHidden && <div className="flex gap-2">{buttons}</div>}
        </div>
      )}
      {showStats && stats.students > 0 && (
        <StatRow key={`stats ${panel.title}`} items={items} className="mb-5 animate-[fade-in_300ms]" />
      )}
      {stats.graded > 0 ? (
        <GradeChart
          stats={stats}
          average={average}
          type={type}
          options={options}
          action={atChart}
          title={panel.title}
          label={`Grades: ${panel.title}`}
          height={260}
        />
      ) : elsewhere ? (
        <>
          <h3 className="mb-2.5 text-[17px] font-semibold">In their other courses</h3>
          <StatRow items={statItems(elsewhere)} className="mb-5" />
          <GradeChart
            stats={elsewhere}
            type={type}
            options={options}
            action={atChart}
            title={panel.title}
            label={`Grades in other courses: ${panel.title}`}
            height={260}
          />
        </>
      ) : (
        <p className="text-muted">
          {stats.students > 0 ? "No letter grades were given." : "There are no grades to show yet."}
        </p>
      )}
      {stats.other.length > 0 && (!options.others || stats.graded === 0) && (
        <p className="mt-3 text-sm text-muted">
          {stats.other.map((o) => `${formatCount(o.count)} ${o.label}`).join(", ")}
        </p>
      )}
      {rating?.quality_rating ? (
        <Rating key={`rating ${panel.title}`} rating={rating} />
      ) : (
        ofProfessor && (
          <>
            <PanelHeading>Rate My Professors</PanelHeading>
            <p className="text-muted">No ratings found.</p>
          </>
        )
      )}
      {children}
    </Panel>
  );
}

function overviewItems(stats: Stats, sections: Grades[]): StatItem[] {
  const share = (from: number, to: number) =>
    formatPercent(stats.counts.slice(from, to).reduce((sum, count) => sum + count, 0) / stats.graded);
  return [
    {
      label: "Got an A",
      value: share(0, 3),
      explain: "A+, A or A-, out of everyone who got a letter grade.",
    },
    { label: "Got a B", value: share(3, 6), explain: "B+, B or B-, out of everyone who got a letter grade." },
    { label: "Got a D or F", value: share(9, 13), explain: "Out of everyone who got a letter grade." },
    {
      label: "Class size",
      value: formatCount(typicalClassSize(sections) ?? 0),
      explain: "Students in a typical section: half are bigger, half are smaller.",
    },
  ];
}

export function PanelHeading({ children }: { children: ReactNode }) {
  return <h3 className="mt-6.5 mb-2.5 text-[17px] font-semibold">{children}</h3>;
}

// Same scale as the grades: green is good for the student, red is bad.
const SCORE_COLORS = ["#d80a37", "#ff8a4d", "#ffe14d", "#6bd40f", "#2db33f"];

/** A score out of 5, with a colored dot for how good it is. */
function Score({ value, lowIsGood = false }: { value: number; lowIsGood?: boolean }) {
  const goodness = lowIsGood ? 6 - value : value;
  const level = goodness >= 4.5 ? 4 : goodness >= 3.75 ? 3 : goodness >= 3 ? 2 : goodness >= 2 ? 1 : 0;
  return (
    <span className="inline-flex items-center gap-2">
      {value.toFixed(1)}
      <i className="size-2.5 rounded-full" style={{ background: SCORE_COLORS[level] }} />
    </span>
  );
}

function ratingItems(rating: RMPInstructor): StatItem[] {
  return [
    { label: "Quality", value: rating.quality_rating ? <Score value={rating.quality_rating} /> : "—" },
    {
      label: "Difficulty",
      value: rating.difficulty_rating ? <Score value={rating.difficulty_rating} lowIsGood /> : "—",
    },
    {
      label: "Would take again",
      // -1 means there aren't enough ratings to say
      value: (rating.would_take_again ?? -1) >= 0 ? `${Math.round(rating.would_take_again!)}%` : "—",
    },
    { label: "Ratings", value: rating.ratings_count ? formatCount(rating.ratings_count) : "—" },
  ];
}

function Tags({ rating }: { rating: RMPInstructor }) {
  const tags = ratingTags(rating);
  if (tags.length === 0) return null;
  return (
    <ul aria-label="Tags" className="mt-3.5 flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li key={tag} className="rounded-lg bg-raised px-2.5 py-1 text-sm">
          {tag}
        </li>
      ))}
    </ul>
  );
}

function Rating({ rating }: { rating: RMPInstructor }) {
  const date = ratingDate(rating);
  return (
    <>
      <PanelHeading>
        {rating.url ? (
          <a
            href={rating.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 underline decoration-1 underline-offset-4 hover:text-link"
          >
            Rate My Professors
            <ExternalLink className="size-4" aria-label="(opens in a new tab)" />
          </a>
        ) : (
          "Rate My Professors"
        )}
        {date && <span className="ml-2 text-sm font-normal text-muted">as of {date}</span>}
      </PanelHeading>
      <StatRow items={ratingItems(rating)} />
      <Tags rating={rating} />
    </>
  );
}

interface ComparePanelProps {
  groups: RankedGroup[];
  average: Best;
  /** All that could be compared. */
  everyone: RankedGroup[];
  /** Whoever teaches then goes first. */
  newest: Newest | null;
  /** What each one is, like "professor". */
  noun: string;
  onRemove: (key: string) => void;
  onClose: () => void;
}

export function ComparePanel({
  groups: picked,
  average,
  everyone,
  newest,
  noun,
  onRemove,
  onClose,
}: ComparePanelProps) {
  const are = noun === "professor" ? "professors" : "courses";
  const groups = useMemo(() => newestFirst(sortByBest(picked, are), newest), [picked, are, newest]);
  const { type, atTop, atChart } = useChartType();
  const [letters, setLetters] = usePreference("compareLetters", ["all", "whole"], "whole");
  const averageLabel = noun === "professor" ? "Course average" : "All their courses";
  // Courses don't have ratings, only professors do.
  const rating = groups.find((g) => g.rating?.quality_rating)?.rating;
  const date = rating && ratingDate(rating);
  const standouts = useMemo(
    () => findStandouts(groups, everyone, are),
    [groups, everyone, are]
  );

  const total = useMemo(() => aggregate(everyone.flatMap((g) => g.sections)), [everyone]);
  const chartOptions = useMemo(
    (): GradeChartOptions => ({ whole: letters === "whole", unit: "share", running: false, others: false }),
    [letters]
  );
  const [pressed, setPressed] = useSharedState("line");
  const [hovered, setHovered] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery(WIDE_QUERY);
  function press(key: string | null) {
    setPressed(key);
    // On phones, the graph has usually scrolled away by the time someone gets to the names.
    if (key !== null && !wide) chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const series = useMemo(
    () => groups.map(({ key, title, stats }, color) => ({ key, title, stats, color })),
    [groups]
  );
  const averageLine = useMemo(() => ({ label: averageLabel, stats: total }), [averageLabel, total]);
  const chart = {
    series,
    average: averageLine,
    options: chartOptions,
    broughtOut: [hovered, pressed].find((key) => groups.some((g) => g.key === key)) ?? null,
  };

  return (
    <Panel
      title={groups.length > 1 ? `Compare (${groups.length})` : "Pick one more"}
      options={
        <>
          {atTop}
          <LetterOptions value={letters} onChange={setLetters} />
        </>
      }
      onClose={onClose}
    >
      <Standouts facts={standouts} />
      {/* These move along when there's more or less above them. */}
      <motion.div ref={chartRef} layout="position" className="scroll-mt-18">
        <ChartHeading label={type === "bars" ? COLUMNS_LABEL : chartLabel(chartOptions)} action={atChart} />
        {type === "bars" ? (
          <CompareColumns {...chart} onHover={setHovered} />
        ) : (
          <GradeLines {...chart} legend={false} height={270} />
        )}
      </motion.div>
      <CompareTable
        groups={groups}
        order={are === "professors" ? "Best match first" : "Highest GPA first"}
        average={average}
        everyone={everyone}
        newest={newest}
        averageLabel={averageLabel}
        pressed={pressed}
        onPress={press}
        onHover={setHovered}
        onRemove={onRemove}
      />
      {date && <p className="border-t border-line pt-3 text-sm text-muted">Rate My Professors as of {date}.</p>}
    </Panel>
  );
}

type Letters = "all" | "whole";

function LetterOptions({ value, onChange }: { value: Letters; onChange: (value: Letters) => void }) {
  return (
    <Options aria-label="Chart options">
      <OptionRow label="Grades">
        <Segmented
          small
          aria-label="Grades"
          value={value}
          onValueChange={(next) => onChange(next as Letters)}
          options={[
            { value: "all", label: "A+ A A−" },
            { value: "whole", label: "A B C" },
          ]}
        />
      </OptionRow>
    </Options>
  );
}

function Standouts({ facts }: { facts: string[] }) {
  if (facts.length === 0) return null;
  return (
    <section className="mb-5">
      <h3 className="mb-1 text-sm text-muted">What stands out</h3>
      <ul className="list-disc space-y-1 pl-4.5 text-[15px] leading-snug marker:text-muted">
        {facts.map((fact) => (
          <li key={fact} className="animate-[fade-in_400ms]">
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}
