import { cn } from "@/lib/cn";
import type { Group } from "@/lib/courses";
import {
  combinedStats,
  filterRows,
  MEDIAN_FILTERS,
  sectionRow,
  sortRows,
  sortOptions,
  sortQuery,
  sortValue,
  type ResultsQuery,
} from "@/lib/resultsQuery";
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
import { Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ArrowLeftRight, X } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { GroupHeader, GroupRow } from "./GroupRow";
import { OverviewCard } from "./OverviewCard";
import { ComparePanel, DetailPanel, PanelHeading } from "./Panels";
import { SectionRows } from "./SectionRows";
import { SectionsList } from "./SectionsList";
import { RelatedLinks, type RelatedItem } from "./RelatedLinks";
import { ShareButton } from "./ShareButton";
import { StatRow, statItems, type StatItem } from "./StatRow";
import { OptionRow, Options, OptionSwitch } from "./ui/options";
import { Pager, usePager } from "./ui/pager";
import { Segmented } from "./ui/segmented";
import { Select } from "./ui/select";
import { IconButton } from "./ui/icon-button";
import { Sheet } from "./ui/sheet";

/** How many names fit in the bar at the bottom, on phones. */
const NAMES_SHOWN = 3;
const PER_PAGE = 10;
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
  /** The search, if it only matched some of the sections. */
  narrowedTo: string | null;
  query: ResultsQuery;
  related: { heading: string; items: RelatedItem[] };
}

/** A course and its professors, or a professor and their courses. */
export function GroupsView(props: GroupsViewProps) {
  const { title, subtitle, sharedWith, rating, noun, defaultPick, upcoming, narrowedTo, query, related } = props;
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

  const compared = [...new Set(query.compare?.split(","))]
    .map((key) => groups.find((g) => g.key === key && g.stats.graded > 0))
    .filter((g) => g !== undefined);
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
  const shown = useMemo(
    () =>
      sortRows(
        filterRows(
          groups.filter((g) => !upcomingOnly || g.upcoming),
          query
        ),
        query,
        ranked
      ),
    [groups, upcomingOnly, query, ranked]
  );

  // The other way to list them: every section, one by one.
  const listsSections = query.view === "sections";
  const sectionsOfUpcoming = listsSections && upcomingCount > 0 && query.nextSem === "1";
  const allRows = useMemo(() => groups.flatMap((g) => g.sections.map(sectionRow)), [groups]);
  const rows = useMemo(() => {
    if (!listsSections) return [];
    const own = sectionsOfUpcoming
      ? groups.filter((g) => g.upcoming).flatMap((g) => g.sections.map(sectionRow))
      : allRows;
    return sortRows(filterRows(own, query), query);
  }, [listsSections, sectionsOfUpcoming, groups, allRows, query]);

  const total = listsSections ? allRows.length : upcomingOnly ? upcomingCount : groups.length;
  const shownCount = listsSections ? rows.length : shown.length;

  // Sections of a row that was linked to or picked from start out visible.
  const [expanded, setExpanded] = useSharedState("open", section ? picked!.key : null);
  const [compareOpen, setCompareOpen] = usePanel("compare");
  // On phones, ticking professors to compare is a mode, so that rows only do one thing at a time.
  const [startedPicking, setPicking] = useState(false);
  const picking = !wide && !listsSections && (startedPicking || compared.length > 0);
  const [overviewOpen, setOverviewOpen] = usePanel("overview");
  // On phones, whoever opens a shared comparison should see it, and not only who's ticked.
  const listOnly = compared.length > 0 && !compareOpen;
  useShareable(PANEL, wide ? null : overviewOpen ? "overview" : listOnly ? "list" : null);
  const openShared = useEffectEvent(() => {
    const panel = readShared(PANEL);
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

  const frozenNextSem = listsSections
    ? query.nextSem
    : upcomingCount > 0
    ? upcomingOnly
      ? "1"
      : "0"
    : undefined;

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

  const clearFilters = () =>
    update(
      {
        filterField: undefined,
        filterMinValue: undefined,
        ...(listsSections && { nextSem: undefined }),
      },
      true
    );

  useArrowKeys((step) => {
    // If focus is on the selected row, it moves along with the selection.
    if (document.activeElement?.matches("[aria-pressed]")) {
      setTimeout(() => {
        const pressed = document.querySelectorAll<HTMLElement>("[aria-pressed=true]");
        pressed[pressed.length - 1]?.focus();
      }, 50);
    }
    if (listsSections) {
      const index = rows.findIndex((r) => r.section.id === query.sectionId);
      const next = index === -1 ? rows[step === 1 ? 0 : rows.length - 1] : rows[index + step];
      if (next) select({ sectionId: next.section.id });
      return;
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

  const overview = (
    <DetailPanel
      title={title}
      titleHidden
      stats={stats}
      sections={allSections}
      rating={rating}
      showStats={false}
    />
  );
  // Next to the list, the title would only repeat what's right above it.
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

  const sort = sortValue(query, ranked);
  const hasRatings = groups.some((g) => g.rating?.quality_rating);
  const canRankBy = PRIORITIES.filter(({ key }) => hasRatings || (key !== "reviews" && key !== "easy"));
  const rankedBy = canRankBy.filter(({ key }) => priorities.has(key)).map(({ short }) => short);

  return (
    <div className="mx-auto max-w-[1240px] animate-rise px-4 pt-4 pb-7 wide:px-6 wide:py-10">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 wide:mb-9">
        <div className="max-wide:w-full">
          <div className="flex items-start justify-between gap-5">
            <h1 className="text-[30px] leading-tight font-bold wide:text-[44px]">{title}</h1>
            <ShareButton />
          </div>
          <p className="text-muted wide:text-lg">
            {subtitle}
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
        </div>
        {wide && <StatRow items={statItems(stats)} />}
      </div>
      {!wide && stats.graded > 0 && (
        <div className="mb-5">
          <OverviewCard stats={stats} rating={rating} onOpen={() => setOverviewOpen(true)} />
        </div>
      )}

      <div className="grid items-start gap-7 wide:grid-cols-2 wide:gap-10">
        <section aria-label={`${noun}s`} className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <Segmented
              aria-label="What to list"
              value={listsSections ? "sections" : upcomingOnly ? "1" : "0"}
              onValueChange={(value) =>
                update(
                  value === "sections"
                    ? { view: "sections", nextSem: undefined, compare: undefined }
                    : { view: undefined, nextSem: value as "0" | "1" },
                  true
                )
              }
              options={[
                ...(upcomingCount > 0 && upcoming
                  ? [{ value: "1", label: `${semesterLabel(upcoming)} (${upcomingCount})` }]
                  : []),
                {
                  value: "0",
                  label: `${upcomingCount > 0 ? "All" : noun === "professor" ? "Professors" : "Courses"} (${
                    groups.length
                  })`,
                },
                { value: "sections", label: `Sections (${allRows.length})` },
              ]}
            />
            <div className="flex gap-2 max-wide:w-full">
              <Select
                aria-label="Sort by"
                value={sort}
                onValueChange={(value) => update(sortQuery(value, query, ranked), true)}
                options={sortOptions(query, hasRatings, ranked)}
              />
              {!wide && !listsSections && shown.filter((g) => g.stats.graded > 0).length > 1 && (
                <button
                  type="button"
                  aria-pressed={picking}
                  onClick={() => (picking ? close() : setPicking(true))}
                  className={cn(
                    "relative mr-auto flex h-11 items-center gap-2 rounded-full border px-4",
                    picking ? "border-fg bg-fg font-semibold text-bg" : "border-line"
                  )}
                >
                  <ArrowLeftRight className="size-4" aria-hidden />
                  {/* The smallest phones only have room for the icon. */}
                  <span className="max-[359px]:sr-only">Compare</span>
                </button>
              )}
              <Options filter aria-label="Filters" active={shownCount < total}>
                <OptionRow label="Median">
                  <Select
                    small
                    aria-label="Filter by median grade"
                    value={query.filterField === "median" ? String(query.filterMinValue) : "any"}
                    onValueChange={(value) =>
                      update(
                        value === "any"
                          ? { filterField: undefined, filterMinValue: undefined }
                          : { filterField: "median", filterMinValue: Number(value) },
                        true
                      )
                    }
                    options={[{ value: "any", label: "Any" }, ...MEDIAN_FILTERS]}
                  />
                </OptionRow>
                {listsSections && upcomingCount > 0 && upcoming && (
                  <OptionSwitch
                    label={`Only ${semesterLabel(upcoming)} ${noun}s`}
                    on={sectionsOfUpcoming}
                    onChange={(on) => update({ nextSem: on ? "1" : undefined }, true)}
                  />
                )}
              </Options>
            </div>
          </div>
          {sort === "match" && !listsSections && shown.length > 1 && (
            <p className="mb-3 text-sm text-muted">
              {rankedBy.length > 0 && `Ranked by ${new Intl.ListFormat("en-US").format(rankedBy)}. `}
              <Options text="Change" aria-label="Change what Best match looks at">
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
          {shownCount < total && (
            <p role="status" className="mb-3 text-sm text-muted">
              Showing {shownCount} of {pluralize(total, listsSections ? "section" : noun)}.{" "}
              <button type="button" className="text-link underline underline-offset-4" onClick={clearFilters}>
                Clear filters
              </button>
            </p>
          )}
          {listsSections && rows.length > 0 ? (
            <SectionsList
              rows={rows}
              selectedId={section?.id}
              describeBy={noun === "professor" ? "professor" : "course"}
              onSelect={(id) => (id === section?.id ? close() : select({ sectionId: id }))}
            />
          ) : !listsSections && shown.length > 0 ? (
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
                  <GroupRow
                    key={group.key}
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
                ))}
              </ul>
              <Pager {...pager} />
            </>
          ) : (
            <p className="border-t border-line py-8 text-muted">
              No {listsSections ? "section" : noun}s match that filter.
            </p>
          )}
        </section>

        <motion.div
          ref={panelRef}
          // On phones, all of this opens in a sheet instead.
          className="sticky top-6 max-h-[calc(100dvh-3rem)] min-w-0 overflow-y-auto rounded-2xl [scrollbar-width:thin] max-wide:hidden"
        >
          {wide && (detail || overview)}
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
            <p role="status" className="min-w-0 flex-1 text-sm text-muted">
              {compared.length === 0
                ? `Pick ${noun}s to compare`
                : compared.length === 1
                ? `Pick another ${noun}`
                : compared.length > NAMES_SHOWN
                ? `${compared.length} ${noun}s picked`
                : compared.map((g) => g.title).join(", ")}
            </p>
            <button
              type="button"
              disabled={compared.length < 2}
              onClick={() => setCompareOpen(true)}
              className="h-11 shrink-0 rounded-full bg-fg px-5 font-semibold text-bg disabled:opacity-40"
            >
              Compare{compared.length > 1 && ` ${compared.length}`}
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
