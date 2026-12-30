import { cn } from "@/lib/cn";
import { newestFirst, newestHeading, newestSemester, type Group } from "@/lib/courses";
import {
  combinedStats,
  filterRows,
  sortRows,
  sortOptions,
  sortQuery,
  sortValue,
  type ResultsQuery,
} from "@/lib/resultsQuery";
import { findCompared } from "@/lib/compare";
import { useDb } from "@/lib/db";
import { measure } from "@/lib/grades";
import { averageRating, bestOf, PRIORITIES, rankGroups, type Best, type RankedGroup } from "@/lib/rank";
import {
  aggregate,
  formatCount,
  formatGpa,
  formatPercent,
  pluralize,
  semesterIndex,
  semesterLabel,
} from "@/lib/stats";
import { markChanged, readShared, useShareable } from "@/lib/share";
import { usePanel } from "@/lib/usePanel";
import { useSharedState } from "@/lib/usePreference";
import { usePriorities } from "@/lib/usePriorities";
import { useArrowKeys } from "@/lib/useArrowKeys";
import { useStartInView } from "@/lib/useStartInView";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import type { RMPInstructor, Semester } from "@utd-grades/db";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowLeftRight, X } from "lucide-react";
import { Fragment, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { GroupHeader, GroupRow } from "./GroupRow";
import { OverviewCard } from "./OverviewCard";
import { ComparePanel, DetailPanel, PanelHeading } from "./Panels";
import { SectionRows } from "./SectionRows";
import { RowHeading } from "./RowHeading";
import { RelatedLinks, type RelatedItem } from "./RelatedLinks";
import { ShareButton } from "./ShareButton";
import { StatRow, statItems, type StatItem } from "./StatRow";
import { Options, OptionSwitch } from "./ui/options";
import { Pager, usePager } from "./ui/pager";
import { Select } from "./ui/select";
import { IconButton } from "./ui/icon-button";
import { Sheet } from "./ui/sheet";

/** How many names fit in the bar at the bottom, on phones. */
const NAMES_SHOWN = 3;
const PER_PAGE = 10;
/** What the list can be of, besides a past semester. */
const NEXT = "next";
const ALL = "all";
/** What shared links call what's open on top of the page, on phones. */
const PANEL = "panel";

interface GroupsViewProps {
  title: string;
  subtitle: string;
  /** Other courses that share some of its classes. */
  sharedWith: string[];
  /** Shown for the whole page: set when the page is about one professor. */
  rating: RMPInstructor | null;
  groups: Group[];
  /** What each group is. */
  noun: string;
  /** The row to start on, unless the URL says otherwise. */
  defaultPick: string | null;
  upcoming: Semester | null;
  /** Whether anything here is on next semester's schedule. */
  hasUpcoming: boolean;
  /** Past semesters with grades, newest first, and the one that everything on the page is about. Null for all. */
  semesters: string[];
  semester: string | null;
  /** The search, if it only matched some of the sections. */
  narrowedTo: string | null;
  query: ResultsQuery;
  related: { heading: string; items: RelatedItem[] };
}

/** A course and its professors, or a professor and their courses. */
export function GroupsView(props: GroupsViewProps) {
  const { title, subtitle, sharedWith, rating, noun, defaultPick, upcoming, narrowedTo, query, related } = props;
  const { hasUpcoming, semesters, semester } = props;
  const db = useDb();
  const missing = useMemo(() => new Set(db.getSemestersWithoutWithdrawals().map(semesterIndex)), [db]);
  // Professors are there to choose between, a professor's courses aren't.
  const ranked = noun === "professor";
  const [priorities, setPriority] = usePriorities();
  const groups = useMemo(
    () => rankGroups(props.groups, priorities, missing),
    [props.groups, priorities, missing]
  );
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);

  // Kept between renders, or the charts would think there's something new to draw, and stop drawing.
  const compared = useMemo(() => findCompared(groups, query.compare), [query.compare, groups]);
  // "none" is what closing the details leaves behind, so that a default pick stays closed.
  const pickKey = query.pick ?? defaultPick;
  const picked =
    compared.length > 0
      ? undefined
      : query.sectionId !== undefined
      ? groups.find((g) => g.sectionIds.has(query.sectionId!))
      : groups.find((g) => g.key === pickKey);
  const section = picked?.sections.find((s) => s.id === query.sectionId);
  const panelRef = useStartInView<HTMLDivElement>(
    compared.length > 0 ? "compare" : section ? String(section.id) : picked?.key ?? null
  );

  const upcomingCount = groups.filter((g) => g.upcoming).length;
  const upcomingOnly =
    upcomingCount > 0 &&
    (query.nextSem === "1" || (query.nextSem === undefined && (!picked || picked.upcoming)));
  const newest = useMemo(() => newestSemester(groups, upcoming), [groups, upcoming]);
  // The best match should be someone they can still take. Other sorts do only what they say.
  const listedFirst = sortValue(query, ranked) === "match" ? newest : null;
  const shown = useMemo(() => {
    const listed = groups.filter((g) => !upcomingOnly || g.upcoming);
    return newestFirst(sortRows(filterRows(listed, query), query, ranked), listedFirst);
  }, [groups, upcomingOnly, query, ranked, listedFirst]);

  // Only older links have a filter.
  const total = upcomingOnly ? upcomingCount : groups.length;

  // Sections of a row that was linked to or picked from start out visible.
  const [expanded, setExpanded] = useSharedState("open", section ? picked!.key : null);
  const [compareOpen, setCompareOpen] = usePanel("compare");
  // On phones, ticking professors to compare is a mode, so that rows only do one thing at a time.
  const [startedPicking, setPicking] = useState(false);
  const picking = !wide && (startedPicking || compared.length > 0);
  const [overviewOpen, setOverviewOpen] = usePanel("overview");
  // On phones, whoever opens a shared comparison should see it, and not only who's ticked.
  const listOnly = compared.length > 0 && !compareOpen;
  useShareable(PANEL, wide ? null : overviewOpen ? "overview" : listOnly ? "list" : null);
  const opensCompare = useLocation({ select: (location) => location.state.opensCompare });
  const openShared = useEffectEvent(() => {
    const panel = opensCompare ? null : readShared(PANEL);
    if (wide || panel === undefined) return;
    markChanged(PANEL);
    if (panel === "overview") setOverviewOpen(true);
    else if (panel === null && compared.length > 1) setCompareOpen(true);
  });
  useEffect(() => openShared(), []);

  function update(changes: Partial<ResultsQuery>, replace = false) {
    void navigate({
      to: "/results",
      search: { ...query, ...changes },
      replace,
      // Changing something in the comparison shouldn't close it on phones.
      ...(replace && { state: true }),
      resetScroll: false,
    });
  }

  const frozenNextSem = upcomingCount > 0 ? (upcomingOnly ? "1" : "0") : undefined;

  const select = (changes: Pick<ResultsQuery, "pick" | "sectionId">) =>
    // Keep the list as it is, rather than letting it follow what's selected.
    update({
      pick: undefined,
      sectionId: undefined,
      compare: undefined,
      nextSem: frozenNextSem,
      ...changes,
    });
  const close = () => {
    setPicking(false);
    select({ pick: defaultPick ? "none" : undefined });
  };

  const comparable = shown.filter((g) => g.stats.graded > 0);
  const comparedCount = comparable.filter((g) => compared.includes(g)).length;

  /** On every page of the list, but not ones that are filtered out. */
  const toggleCompareAll = (add: boolean) =>
    setCompared([
      ...compared.filter((g) => add || !comparable.includes(g)),
      ...(add ? comparable.filter((g) => !compared.includes(g)) : []),
    ]);

  const toggleCompare = (key: string, add: boolean) =>
    setCompared([...compared.filter((g) => g.key !== key), ...(add ? groups.filter((g) => g.key === key) : [])]);

  function setCompared(next: RankedGroup[]) {
    // Stays on when the last one is unticked.
    setPicking(true);
    update(
      {
        compare: next.map((g) => g.key).join(",") || undefined,
        pick: defaultPick ? "none" : undefined,
        sectionId: undefined,
        nextSem: frozenNextSem,
      },
      true
    );
  }

  const showSemester = (value: string) =>
    update(
      {
        semester: semesters.includes(value) ? value : undefined,
        nextSem: value === NEXT ? "1" : value === ALL && hasUpcoming ? "0" : undefined,
        // The section may not be from then, but whoever taught it can still be there.
        ...(section && { sectionId: undefined, pick: picked!.key }),
      },
      true
    );

  const clearFilter = () =>
    update({ filterField: undefined, filterMinValue: undefined }, true);

  useArrowKeys((step) => {
    // If focus is on the selected row, it moves along with the selection.
    if (document.activeElement?.matches("[aria-pressed]")) {
      setTimeout(() => {
        const pressed = document.querySelectorAll<HTMLElement>("[aria-pressed=true]");
        pressed[pressed.length - 1]?.focus();
      }, 50);
    }
    if (section) {
      const { sections } = picked!;
      const next = sections[sections.indexOf(section) + step];
      if (next) update({ sectionId: next.id }, true);
      return;
    }
    const index = picked ? shown.indexOf(picked) : -1;
    const next = index === -1 ? shown[step === 1 ? 0 : shown.length - 1] : shown[index + step];
    if (next) select({ pick: next.key });
  });

  const stats = useMemo(() => combinedStats(groups), [groups]);
  const best = useMemo(() => bestOf(shown), [shown]);
  // Kept between renders, or the charts would think there's something new to draw.
  const sectionPanel = useMemo(
    () => (section ? { sections: [section], stats: aggregate([section]) } : null),
    [section]
  );
  const { visible, start, pager } = usePager(shown, PER_PAGE, (g) => g.key, picked?.key);
  const allSections = useMemo(() => groups.flatMap((g) => g.sections), [groups]);

  // Someone who's new may not have any grades to draw.
  const drawn = sectionPanel?.stats ?? picked?.stats;
  const detailHasGraph =
    compared.length > 0 || (drawn?.graded ?? 0) > 0 || Boolean(!section && picked?.elsewhere);

  const overview = (
    <DetailPanel
      title={title}
      titleHidden
      stats={stats}
      sections={allSections}
      rating={rating}
      showStats={false}
      controlsHidden={detailHasGraph}
    />
  );
  // On wide screens, the title is right next to it.
  const overviewSheet = (
    <DetailPanel
      title={title}
      subtitle={subtitle}
      stats={stats}
      sections={allSections}
      rating={rating}
      showStats={false}
      onClose={() => setOverviewOpen(false)}
    >
      {sharedWith.length > 0 && (
        <p className="mt-3 text-sm text-muted">Includes classes shared with {sharedWith.join(", ")}.</p>
      )}
    </DetailPanel>
  );

  const average = useMemo(
    (): Best => ({
      mean: stats.mean,
      a: measure("a", allSections, missing),
      dfw: measure("dfw", allSections, missing),
      rating: averageRating(groups),
    }),
    [stats, allSections, missing, groups]
  );

  const usual = useMemo(
    () => ({ label: noun === "professor" ? "Course average" : "All their courses", stats }),
    [noun, stats]
  );

  // "Course" rows are only ever new to the professor whose page it is.
  const emptyText = noun === "professor" ? "New to this course" : "First time teaching this";

  let detail = null;
  let detailTitle = "";
  if (compared.length > 0) {
    detailTitle = "Compare";
    detail = (
      <ComparePanel
        groups={compared}
        average={average}
        everyone={groups}
        newest={newest}
        noun={noun}
        onRemove={(key) => toggleCompare(key, false)}
        onClose={wide ? close : () => setCompareOpen(false)}
      />
    );
  } else if (picked) {
    detailTitle = picked.title;
    const count = picked.sections.length;
    const past = count > 0 ? `${count} past ${count === 1 ? "section" : "sections"}` : emptyText;
    const more =
      noun === "professor"
        ? { label: "All courses", query: { search: picked.title, who: picked.key } }
        : { label: "All professors", query: { search: picked.title } };
    detail =
      section && sectionPanel ? (
        <DetailPanel
          title={`${section.subject} ${section.catalogNumber}.${section.section}`}
          subtitle={`${noun === "professor" ? picked.title : title}, ${semesterLabel(section.semester)}`}
          {...sectionPanel}
          average={usual}
          rating={picked.rating}
          ofProfessor={noun === "professor"}
          more={more}
          showStats
          back={{ label: picked.title, onClick: () => select({ pick: picked.key }) }}
          onClose={close}
        />
      ) : (
        <DetailPanel
          title={picked.title}
          subtitle={[picked.subtitle, past].filter(Boolean).join(" · ")}
          stats={picked.stats}
          average={usual}
          items={ranked ? itemsAgainst(picked, average) : undefined}
          elsewhere={picked.elsewhere}
          sections={picked.sections}
          rating={picked.rating}
          ofProfessor={noun === "professor"}
          more={more}
          showStats
          onClose={close}
        >
          {!wide && picked.stats.graded > 0 && (
            <div className="mt-6">
              {groups.length > 1 && (
                <button
                  type="button"
                  onClick={() => toggleCompare(picked.key, true)}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-field font-semibold active:bg-raised"
                >
                  <ArrowLeftRight className="size-4.5" aria-hidden />
                  Compare with others
                </button>
              )}
              <PanelHeading>Past sections</PanelHeading>
              <SectionRows sections={picked.sections} onSelect={(id) => select({ sectionId: id })} />
            </div>
          )}
        </DetailPanel>
      );
  }

  // On wide screens, the list makes room for the details, which start below the course's graph.
  const opened = wide && detail !== null;
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpened = useRef(false);
  useEffect(() => {
    const before = wasOpened.current;
    wasOpened.current = opened;
    if (!opened || before) return;
    // The router puts the page where it was first, after going back to it.
    const frame = requestAnimationFrame(() => {
      const top = listRef.current?.getBoundingClientRect().top ?? 0;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (top > 0) scrollBy({ top, behavior: still ? "auto" : "smooth" });
    });
    return () => {
      cancelAnimationFrame(frame);
      wasOpened.current = before;
    };
  }, [opened]);

  const sort = sortValue(query, ranked);
  const hasRatings = groups.some((g) => g.rating?.quality_rating);
  const canRankBy = PRIORITIES.filter(({ key }) => hasRatings || (key !== "reviews" && key !== "easy"));
  const rankedBy = canRankBy.filter(({ key }) => priorities.has(key)).map(({ short }) => short);

  return (
    // The padding of the graphs reaches a little past the edge of smaller windows, which would make the page scroll sideways.
    <div className="mx-auto max-w-[1240px] animate-rise px-4 pt-4 pb-7 wide:overflow-x-clip wide:px-6 wide:py-10">
      <div className="mb-3.5 wide:mb-10 wide:grid wide:grid-cols-2 wide:items-center wide:gap-10">
        {/* With reviews below the graph, the middle would be too far down. */}
        <div className={cn("min-w-0", rating && "wide:self-start wide:pt-28")}>
          <div className="flex items-start justify-between gap-5">
            <h1 className="text-[30px] leading-tight font-bold wide:text-[44px]">{title}</h1>
            <ShareButton />
          </div>
          <p className="text-muted wide:text-lg">
            <span key={subtitle} className="animate-[fade-in_400ms]">
              {subtitle}
            </span>
            {/* Wide screens have it with the other stats. */}
            {!wide && stats.students > 0 && (
              <span className="whitespace-nowrap"> · {pluralize(stats.students, "student")}</span>
            )}
          </p>
          {wide && sharedWith.length > 0 && (
            <p className="text-sm text-muted">Includes classes shared with {sharedWith.join(", ")}</p>
          )}
          {narrowedTo && (
            <p className="mt-1 text-sm">
              Only sections matching “{narrowedTo}”.{" "}
              <Link
                to="/results"
                search={{ search: title }}
                className="text-link underline underline-offset-4"
              >
                Show all of {title}
              </Link>
            </p>
          )}
          {wide && (
            <StatRow key={semester ?? ALL} items={statItems(stats)} className="mt-9 animate-[fade-in_400ms]" />
          )}
        </div>
        {/* Part of the page instead of a card. Its padding goes outside, so that it lines up with what's below it. */}
        {wide && <div className="-mr-6 min-w-0 [--card:var(--bg)] min-[960px]:-mr-6.5">{overview}</div>}
      </div>
      {!wide && stats.graded > 0 && (
        <div key={semester ?? ALL} className="mb-5 animate-[fade-in_400ms]">
          <OverviewCard stats={stats} rating={rating} onOpen={() => setOverviewOpen(true)} />
        </div>
      )}

      <div
        ref={listRef}
        className={cn(
          "grid items-start wide:border-t wide:border-line wide:pt-10 wide:transition-[grid-template-columns] wide:duration-500 wide:ease-smooth",
          opened ? "wide:grid-cols-[1fr_1fr]" : "wide:grid-cols-[1fr_0fr]"
        )}
      >
        <section aria-label={`${noun}s`} className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <div className="flex items-center gap-3">
              {(hasUpcoming || semesters.length > 1) && (
                <Select
                  aria-label="Semester"
                  value={semester ?? (upcomingOnly ? NEXT : ALL)}
                  onValueChange={showSemester}
                  options={[
                    ...(hasUpcoming && upcoming
                      ? [{ value: NEXT, label: `Teaching ${semesterLabel(upcoming)}` }]
                      : []),
                    { value: ALL, label: "All semesters" },
                    ...semesters.map((label, i) => ({ value: label, label, divided: i === 0 })),
                  ]}
                />
              )}
              <p role="status" className="text-muted max-wide:hidden">
                <span key={shown.length} className="animate-[fade-in_300ms]">
                  {pluralize(shown.length, noun)}
                </span>
              </p>
            </div>
            {!wide && shown.filter((g) => g.stats.graded > 0).length > 1 && (
              <button
                type="button"
                onClick={() => setPicking(true)}
                className={cn(
                  "relative flex h-10 items-center gap-2 rounded-full border border-line px-3.5 text-[15px] transition-[opacity,visibility] duration-200 after:absolute after:inset-x-0 after:-inset-y-1",
                  // The bar at the bottom has its own, and one to stop.
                  picking && "invisible opacity-0"
                )}
              >
                <ArrowLeftRight className="size-4" aria-hidden />
                {/* The smallest phones only have room for the icon. */}
                <span className="max-[359px]:sr-only">Compare</span>
              </button>
            )}
          </div>
          <div className="mb-3 flex items-center gap-2 text-sm">
            <span aria-hidden className="shrink-0 text-muted max-wide:hidden">
              Sort by
            </span>
            <Select
              small={wide}
              aria-label="Sort by"
              value={sort}
              onValueChange={(value) => update(sortQuery(value, ranked), true)}
              options={sortOptions(hasRatings, ranked)}
            />
            {sort === "match" && (
              <p className="min-w-0 animate-[fade-in_300ms] text-muted">
                <span className="max-[374px]:hidden">by </span>
                <Options
                  text={rankedBy.length > 0 ? new Intl.ListFormat("en-US").format(rankedBy) : "nothing yet"}
                  aria-label="Change what Best match is based on"
                >
                  {canRankBy.map(({ key, label }) => (
                    <OptionSwitch
                      key={key}
                      label={label}
                      on={priorities.has(key)}
                      onChange={(on) => setPriority(key, on)}
                    />
                  ))}
                </Options>
              </p>
            )}
          </div>
          {shown.length < total && (
            <p role="status" className="mb-3 text-sm text-muted">
              Showing {shown.length} of {pluralize(total, noun)}.{" "}
              <button type="button" className="text-link underline underline-offset-4" onClick={clearFilter}>
                Clear filter
              </button>
            </p>
          )}
          {shown.length > 0 ? (
            <>
              <GroupHeader
                rated={hasRatings}
                compared={
                  comparable.length < 2
                    ? null
                    : comparedCount === 0
                    ? "none"
                    : comparedCount < comparable.length
                    ? "some"
                    : "all"
                }
                picking={picking}
                onCompareAll={toggleCompareAll}
              />
              <ul className="border-b border-line">
                {visible.map((group, i) => (
                  <Fragment key={group.key}>
                  <RowHeading text={newestHeading(shown, group, visible[i - 1], listedFirst)} />
                  <GroupRow
                    group={group}
                    best={best}
                    average={average}
                    rated={hasRatings}
                    first={i === 0}
                    top={sort === "match" && start + i === 0 && shown.length > 1 && group.match !== null}
                    emptyText={emptyText}
                    selected={group === picked}
                    selectedSectionId={section?.id}
                    compared={compared.includes(group)}
                    expanded={expanded === group.key}
                    picking={picking}
                    onSelect={() => (group === picked && !section ? close() : select({ pick: group.key }))}
                    onSelectSection={(id) => select({ sectionId: id })}
                    onCompare={(add) => toggleCompare(group.key, add)}
                    onExpand={() => setExpanded(expanded === group.key ? null : group.key)}
                  />
                  </Fragment>
                ))}
              </ul>
              <Pager {...pager} />
            </>
          ) : (
            <p className="border-t border-line py-8 text-muted">
              No {noun}s match that filter.
            </p>
          )}
        </section>

        <motion.div
          ref={panelRef}
          // On phones, all of this opens in a sheet instead.
          className={cn(
            "sticky top-0 -mt-6.5 max-h-dvh min-w-0 overflow-x-hidden overflow-y-auto [--card:var(--bg)] [scrollbar-width:none] max-wide:hidden",
            opened && "-mr-6 min-[960px]:-mr-6.5"
          )}
        >
          {opened && (
            // As wide as it ends up, so that nothing in it moves while the list makes room.
            <div className="w-[calc(min(100vw,1240px)/2)] animate-[fade-in_400ms_150ms_backwards] pl-4">{detail}</div>
          )}
        </motion.div>
      </div>

      <motion.div layout="position">
        {related.items.length > 0 && <RelatedLinks {...related} />}
      </motion.div>

      {picking && (
        <>
          <div aria-hidden className="h-20" />
          <div className="fixed inset-x-0 bottom-0 z-20 flex animate-rise items-center gap-3 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <IconButton aria-label="Stop comparing" onClick={close}>
              <X className="size-4.5" aria-hidden />
            </IconButton>
            <p role="status" className="min-w-0 flex-1 text-[15px] text-muted">
              {compared.length > NAMES_SHOWN
                ? `${compared.length} ${noun}s picked`
                : compared.map((g) => g.title).join(", ")}
            </p>
            <button
              type="button"
              disabled={compared.length === 1}
              onClick={() => {
                if (compared.length === 0) setCompared(comparable);
                setCompareOpen(true);
              }}
              className="h-11 shrink-0 rounded-full bg-fg px-5 font-semibold text-bg transition-opacity duration-200 disabled:opacity-40"
            >
              Compare
              {compared.length === 0 ? ` all ${comparable.length}` : compared.length > 1 && ` ${compared.length}`}
            </button>
          </div>
        </>
      )}
      {!wide && (
        <Sheet
          open={overviewOpen || (compared.length > 0 ? compareOpen : picked !== undefined)}
          onClose={() =>
            overviewOpen ? setOverviewOpen(false) : compared.length > 0 ? setCompareOpen(false) : close()
          }
          title={overviewOpen ? title : section ? `${detailTitle}, ${section.section}` : detailTitle}
        >
          {overviewOpen ? overviewSheet : detail}
        </Sheet>
      )}
    </div>
  );
}

/** A professor's numbers, next to the whole course's. */
function itemsAgainst(
  { stats, a, dfw }: RankedGroup,
  average: Best
): StatItem[] {
  const percent = (value: number | null) => (value === null ? "—" : formatPercent(value));
  return [
    { label: "Mean GPA", value: formatGpa(stats.mean), note: `Course: ${formatGpa(average.mean)}` },
    { label: "Got an A", value: percent(a), note: `Course: ${percent(average.a)}` },
    { label: "D, F or withdrew", value: percent(dfw), note: `Course: ${percent(average.dfw)}` },
    { label: "Median", value: stats.median ?? "—" },
    {
      label: "Students",
      value: formatCount(stats.students),
      // The list counts those, and the rest withdrew or took it pass/fail.
      note: stats.graded < stats.students ? pluralize(stats.graded, "grade") : undefined,
    },
  ];
}
