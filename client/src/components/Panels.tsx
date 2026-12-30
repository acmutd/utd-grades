import { findStandouts, METRICS, TIME_METRICS, type TimeMetric } from "@/lib/compare";
import type { Missing } from "@/lib/grades";
import type { Best, RankedGroup } from "@/lib/rank";
import { usePreference, useSwitch } from "@/lib/usePreference";
import { useSideScroll } from "@/lib/useSideScroll";
import { ratingDate, ratingTags } from "@/lib/people";
import {
  formatCount,
  formatGpa,
  formatPercent,
  pluralize,
  typicalClassSize,
  type Stats,
} from "@/lib/stats";
import type { Grades, RMPInstructor } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { CompareTable } from "./CompareTable";
import { CompareLines } from "./charts/CompareLines";
import { CompareMap } from "./charts/CompareMap";
import { CompareTime } from "./charts/CompareTime";
import { chartTop, GradeChart, useGradeChartOptions, type GradeChartOptions } from "./charts/GradeChart";
import { CompareBars } from "./CompareBars";
import { StatRow, statItems, type StatItem } from "./StatRow";
import { IconButton } from "./ui/icon-button";
import { OptionRow, Options, OptionSwitch } from "./ui/options";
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
  ofProfessor,
  showStats,
  children,
  ...panel
}: DetailPanelProps) {
  const { options, button } = useGradeChartOptions((elsewhere ?? stats).other.length > 0);
  return (
    <Panel {...panel} options={stats.graded > 0 || elsewhere ? button : null}>
      {!showStats && stats.graded > 0 && (
        <div className="mb-5 flex items-start justify-between gap-3">
          <StatRow items={overviewItems(stats, sections)} className="max-wide:flex-1" />
          {panel.titleHidden && button}
        </div>
      )}
      {showStats && stats.students > 0 && (
        <StatRow key={`stats ${panel.title}`} items={items} className="mb-5 animate-[fade-in_300ms]" />
      )}
      {stats.graded > 0 ? (
        <>
          <GradeChart stats={stats} options={options} label={`Grades: ${panel.title}`} height={260} />
        </>
      ) : elsewhere ? (
        <>
          <h3 className="mb-2.5 text-[17px] font-semibold">In their other courses</h3>
          <StatRow items={statItems(elsewhere)} className="mb-5" />
          <GradeChart
            stats={elsewhere}
            options={options}
            label={`Grades in other courses: ${panel.title}`}
            height={260}
          />
        </>
      ) : (
        <p className="text-muted">
          {stats.students > 0 ? "No letter grades were given." : "There are no grades to show yet."}
        </p>
      )}
      {stats.other.length > 0 && (options.running || !options.others || stats.graded === 0) && (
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
  /** What each one is, like "professor". */
  noun: string;
  missing: Missing;
  onAdd: (key: string) => void;
  onRemove: (key: string) => void;
  onClose: () => void;
}

const VIEWS = ["bars", "lines", "time", "map", "graphs", "table"] as const;
const VIEW_OPTIONS = [
  { value: "bars", label: "Bars" },
  { value: "lines", label: "Lines" },
  { value: "time", label: "Time" },
  { value: "map", label: "Map" },
  { value: "graphs", label: "Graphs" },
  { value: "table", label: "Table" },
];

export function ComparePanel({
  groups,
  average,
  everyone,
  noun,
  missing,
  onAdd,
  onRemove,
  onClose,
}: ComparePanelProps) {
  const [view, setView] = usePreference("compare", VIEWS, "bars");
  const [letters, setLetters] = usePreference("compareLetters", ["all", "whole"], "whole");
  const [running, setRunning] = useSwitch("compareRunning", true);
  const [timeMetric, setTimeMetric] = usePreference("compareTime", TIME_METRICS, "gpa");
  const graphs = useGradeChartOptions(groups.some((g) => g.stats.other.length > 0));
  const { head, body, more, onScroll, move, onHeadScroll } = useSideScroll(groups.length, view === "table");
  // Courses don't have ratings, only professors do.
  const rating = groups.find((g) => g.rating?.quality_rating)?.rating;
  const date = (view === "bars" || view === "map" || view === "table") && rating && ratingDate(rating);
  const standouts = useMemo(
    () => findStandouts(groups, everyone, noun === "professor" ? "professors" : "courses"),
    [groups, everyone, noun]
  );

  const options = {
    bars: (
      <Options aria-label="Chart options">
        <OptionRow label="Grades">
          <Segmented
            small
            aria-label="Grades"
            value={letters}
            onValueChange={(value) => setLetters(value as typeof letters)}
            options={[
              { value: "all", label: "A+ A A−" },
              { value: "whole", label: "A B C" },
            ]}
          />
        </OptionRow>
      </Options>
    ),
    lines: (
      <Options aria-label="Chart options">
        <OptionSwitch label="Add up: this grade or better" on={running} onChange={setRunning} />
      </Options>
    ),
    time: (
      <Options aria-label="Chart options">
        <OptionRow label="Show">
          <Segmented
            small
            aria-label="Show"
            value={timeMetric}
            onValueChange={(value) => setTimeMetric(value as TimeMetric)}
            options={TIME_METRICS.map((key) => ({ value: key, label: METRICS.find((m) => m.key === key)!.label }))}
          />
        </OptionRow>
      </Options>
    ),
    map: null,
    graphs: graphs.button,
    // Swiping does the same on phones, but not every mouse can scroll sideways.
    table: (more.before || more.after) && (
      <>
        <IconButton aria-label="Show previous" disabled={!more.before} onClick={() => move(-1)}>
          <ChevronLeft className="size-4.5" aria-hidden />
        </IconButton>
        <IconButton aria-label="Show next" disabled={!more.after} onClick={() => move(1)}>
          <ChevronRight className="size-4.5" aria-hidden />
        </IconButton>
      </>
    ),
  }[view];

  return (
    <Panel
      title={groups.length > 1 ? `Compare (${groups.length})` : "Pick one more"}
      options={options}
      onClose={onClose}
    >
      <div className="mb-4">
        <Segmented
          small
          fill
          aria-label="Show as"
          value={view}
          onValueChange={(value) => setView(value as typeof view)}
          options={VIEW_OPTIONS}
        />
      </div>
      {view === "bars" && (
        <>
          <Standouts facts={standouts} />
          <CompareBars groups={groups} average={average} whole={letters === "whole"} onRemove={onRemove} />
        </>
      )}
      {view === "lines" && <CompareLines groups={groups} running={running} />}
      {view === "time" && (
        <CompareTime
          groups={groups}
          everyone={everyone}
          metric={timeMetric}
          missing={missing}
          averageLabel={noun === "professor" ? "Course average" : "All their courses"}
        />
      )}
      {view === "map" && <CompareMap groups={groups} everyone={everyone} noun={noun} onAdd={onAdd} />}
      {view === "graphs" && <CompareGraphs groups={groups} options={graphs.options} />}
      {view === "table" && (
        <CompareTable
          groups={groups}
          average={average}
          headRef={head}
          bodyRef={body}
          onScroll={onScroll}
          onHeadScroll={onHeadScroll}
          onRemove={onRemove}
        />
      )}
      {date && <p className="border-t border-line pt-3 text-sm text-muted">Rate My Professors as of {date}.</p>}
    </Panel>
  );
}

function Standouts({ facts }: { facts: string[] }) {
  if (facts.length === 0) return null;
  return (
    <section className="mb-4">
      <h3 className="mb-1 text-sm text-muted">What stands out</h3>
      <ul className="list-disc space-y-1 pl-4.5 text-[15px] leading-snug marker:text-muted">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </section>
  );
}

/** Everyone's usual graph, with the same scale. */
function CompareGraphs({ groups, options }: { groups: RankedGroup[]; options: GradeChartOptions }) {
  const top = chartTop(options, ...groups.map((g) => g.stats));
  return groups.map(({ key, title, stats }) => (
    <div key={key} className="border-t border-line py-4">
      <div className="flex flex-wrap justify-between gap-x-3">
        <h3 className="font-bold">{title}</h3>
        <p className="text-sm text-muted">
          {formatGpa(stats.mean)} GPA · {pluralize(stats.graded, "grade")}
        </p>
      </div>
      <GradeChart stats={stats} options={options} label={`Grades: ${title}`} height={150} top={top} />
    </div>
  ));
}
