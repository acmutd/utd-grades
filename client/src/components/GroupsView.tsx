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
import { measure } from "@/lib/explore";
import { bestOf, PRIORITIES, rankGroups, type RankedGroup } from "@/lib/rank";
import {
  aggregate,
  formatCount,
  formatGpa,
  formatPercent,
  pluralize,
  semesterIndex,
  semesterLabel,
} from "@/lib/stats";
import { usePriorities } from "@/lib/usePriorities";
import { useArrowKeys } from "@/lib/useArrowKeys";
import { useStickyTop } from "@/lib/useStickyTop";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import type { RMPInstructor, Semester } from "@utd-grades/db";
import { Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { GroupHeader, GroupRow } from "./GroupRow";
import { ComparePanel, DetailPanel } from "./Panels";
import { SectionsList } from "./SectionsList";
import { MoreAbout } from "./MoreAbout";
import type { RelatedItem } from "./RelatedLinks";
import { StatRow, statItems, type StatItem } from "./StatRow";
import { OptionRow, Options, OptionSwitch } from "./ui/options";
import { Pager, usePager } from "./ui/pager";
import { Segmented } from "./ui/segmented";
import { Select } from "./ui/select";
import { Sheet } from "./ui/sheet";

const MAX_COMPARED = 3;
const PER_PAGE = 10;

interface GroupsViewProps {
  title: string;
  subtitle: string;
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
  const { title, subtitle, rating, noun, defaultPick, upcoming, narrowedTo, query, related } = props;
  const { ref: panelRef, top: panelTop } = useStickyTop<HTMLDivElement>();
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

  const compared = (query.compare?.split(",") ?? [])
    .map((key) => groups.find((g) => g.key === key && g.stats.graded > 0))
    .filter((g) => g !== undefined)
    .slice(0, MAX_COMPARED);
  // "none" is what closing the details leaves behind, so that a default pick stays closed.
  const pickKey = query.pick ?? defaultPick;
  const picked =
    compared.length > 0
      ? undefined
      : query.sectionId !== undefined
      ? groups.find((g) => g.sectionIds.has(query.sectionId!))
      : groups.find((g) => g.key === pickKey);
  const section = picked?.sections.find((s) => s.id === query.sectionId);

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
  const [expanded, setExpanded] = useState<string | null>(section ? picked!.key : null);
  const [compareOpen, setCompareOpen] = useState(false);

  function update(changes: Partial<ResultsQuery>, replace = false) {
    void navigate({
      to: "/results",
      search: { ...query, ...changes },
      replace,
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
    setCompareOpen(false);
    select({ pick: defaultPick ? "none" : undefined });
  };

  function toggleCompare(key: string, add: boolean) {
    const keys = compared.map((g) => g.key).filter((k) => k !== key);
    // Ticking a fourth replaces the first.
    const next = add ? [...keys.slice(1 - MAX_COMPARED), key] : keys;
    update(
      {
        compare: next.join(",") || undefined,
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
  const focus = useMemo(
    () => (upcomingOnly && !listsSections ? groups.filter((g) => g.upcoming) : null),
    [groups, upcomingOnly, listsSections]
  );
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

  const average = useMemo(
    () => ({ a: measure("a", allSections, missing), dfw: measure("dfw", allSections, missing) }),
    [allSections, missing]
  );

  // "Course" rows are only ever new to the professor whose page it is.
  const emptyText = noun === "professor" ? "New to this course" : "First time teaching this";

  let detail = null;
  let detailTitle = "";
  if (compared.length > 0) {
    detailTitle = "Compare";
    detail = <ComparePanel groups={compared} onClose={close} />;
  } else if (picked) {
    detailTitle = picked.title;
    const count = picked.sections.length;
    const facts = [
      picked.upcoming && upcoming
        ? `${semesterLabel(upcoming)}: ${
            picked.upcomingSections.length === 1 ? "section" : "sections"
          } ${picked.upcomingSections.join(", ")}`
        : null,
      count > 0 ? `${count} past ${count === 1 ? "section" : "sections"}` : emptyText,
    ].filter(Boolean);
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
          courseRating={picked.courseRating}
          ofProfessor={noun === "professor"}
          more={more}
          showStats
          onClose={close}
        />
      ) : (
        <DetailPanel
          title={picked.title}
          subtitle={[picked.subtitle, ...facts].filter(Boolean).join(" · ")}
          stats={picked.stats}
          items={ranked ? itemsAgainst(picked, stats.mean, average) : undefined}
          elsewhere={picked.elsewhere}
          sections={picked.sections}
          rating={picked.rating}
          courseRating={picked.courseRating}
          ofProfessor={noun === "professor"}
          more={more}
          showStats
          onClose={close}
        />
      );
  }

  const sort = sortValue(query, ranked);
  const hasRatings = groups.some((g) => g.rating?.quality_rating);

  return (
    <div className="mx-auto max-w-[1240px] animate-rise px-4 py-7 wide:px-6 wide:py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 wide:mb-9">
        <div>
          <h1 className="text-[34px] leading-tight font-bold wide:text-[44px]">{title}</h1>
          <p className="text-lg text-muted">{subtitle}</p>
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
        <StatRow items={statItems(stats)} />
      </div>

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
            <div className="flex flex-wrap gap-2">
              <Select
                aria-label="Sort by"
                value={sort}
                onValueChange={(value) => update(sortQuery(value, query, ranked), true)}
                options={sortOptions(query, hasRatings, ranked)}
              />
              <Options aria-label="List options" active={shownCount < total}>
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
                {sort === "match" && (
                  <div
                    role="group"
                    aria-label="Best match looks at"
                    className="mt-1 border-t border-line pt-2"
                  >
                    <p aria-hidden className="text-sm text-muted">
                      Best match looks at
                    </p>
                    {PRIORITIES.filter(({ key }) => hasRatings || (key !== "reviews" && key !== "easy")).map(
                      ({ key, label }) => (
                        <OptionSwitch
                          key={key}
                          label={label}
                          on={priorities.has(key)}
                          onChange={(on) => setPriority(key, on)}
                        />
                      )
                    )}
                  </div>
                )}
              </Options>
            </div>
          </div>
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
              <GroupHeader rated={hasRatings} />
              <ul className="border-b border-line">
                {visible.map((group, i) => (
                  <GroupRow
                    key={group.key}
                    group={group}
                    best={best}
                    rated={hasRatings}
                    top={sort === "match" && start + i === 0 && shown.length > 1 && group.match !== null}
                    emptyText={emptyText}
                    selected={group === picked}
                    selectedSectionId={section?.id}
                    compared={compared.includes(group)}
                    expanded={expanded === group.key}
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
          // On phones it's below the list. Next to it, it stays put.
          layout={wide ? false : "position"}
          style={{ top: panelTop }}
          className="min-w-0 wide:sticky"
        >
          {(wide && detail) || overview}
        </motion.div>
      </div>

      <motion.div layout="position">
        <MoreAbout groups={groups} focus={focus} missing={missing} noun={noun} related={related} />
      </motion.div>

      {!wide && compared.length > 0 && (
        <div className="sticky bottom-4 z-20 mt-6 flex justify-center">
          <button
            type="button"
            disabled={compared.length < 2}
            onClick={() => setCompareOpen(true)}
            className="h-12 animate-rise rounded-full bg-fg px-6 font-semibold text-bg shadow-xl"
          >
            {compared.length < 2 ? "Tick another to compare" : `Compare ${compared.length}`}
          </button>
        </div>
      )}
      {!wide && (
        <Sheet
          open={compared.length > 0 ? compareOpen : picked !== undefined}
          onClose={() => (compared.length > 0 ? setCompareOpen(false) : close())}
          title={detailTitle}
        >
          {detail}
        </Sheet>
      )}
    </div>
  );
}

/** A professor's numbers, next to the whole course's. */
function itemsAgainst(
  group: RankedGroup,
  mean: number | null,
  average: { a: number | null; dfw: number | null }
): StatItem[] {
  const percent = (value: number | null) => (value === null ? "—" : formatPercent(value));
  return [
    { label: "Mean GPA", value: formatGpa(group.stats.mean), note: `Course: ${formatGpa(mean)}` },
    { label: "Got an A", value: percent(group.a), note: `Course: ${percent(average.a)}` },
    { label: "D, F or withdrew", value: percent(group.dfw), note: `Course: ${percent(average.dfw)}` },
    { label: "Median", value: group.stats.median ?? "—" },
    { label: "Students", value: formatCount(group.stats.students) },
  ];
}
