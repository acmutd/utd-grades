import { Browse } from "@/components/Browse";
import { CoreClasses } from "@/components/CoreClasses";
import { GroupsView } from "@/components/GroupsView";
import { Message, MessagePage } from "@/components/Message";
import { commonTitle, courseCode, groupCourses, groupProfessors, groupsOf, pastSemesters, sharedCourses } from "@/lib/courses";
import { useDb } from "@/lib/db";
import { findRating, groupSectionsByProfessor, newestName } from "@/lib/people";
import { getSuggestionIndex, suggestClosest } from "@/lib/suggest";
import { groupBy } from "@/lib/groupBy";
import type { RelatedItem } from "@/components/RelatedLinks";
import { resolveSearch, type Resolution } from "@/lib/resolveSearch";
import type { ResultsQuery } from "@/lib/resultsQuery";
import { useSharedUrl } from "@/lib/share";
import { aggregate, pluralize } from "@/lib/stats";
import type { Grades, GradesDatabase } from "@utd-grades/db";
import { getRouteApi, Link } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { Component, Suspense, useCallback, useEffect, useMemo, type ReactNode } from "react";

const route = getRouteApi("/results");

export function Results() {
  const query = route.useSearch();
  const navigate = route.useNavigate();
  const setShow = useCallback(
    (show: string) =>
      void navigate({
        search: (current) => ({ ...current, show }),
        replace: true,
        resetScroll: false,
        state: true,
      }),
    [navigate]
  );
  useSharedUrl(query, setShow);

  useEffect(() => {
    document.title = query.search ? `${query.search} - UTD Grades` : "UTD Grades";
  }, [query.search]);

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
      <MessagePage search={query.search}>
        <LoadError>
          <Suspense fallback={<Loading />}>
            <Content query={query} />
          </Suspense>
        </LoadError>
      </MessagePage>
    </MotionConfig>
  );
}

function Loading() {
  return (
    <div role="status" className="mx-auto max-w-[1240px] px-4 py-7 wide:px-6 wide:py-10">
      {/* Only shows up if it takes a while. */}
      <p className="flex h-11 animate-[fade-in_300ms_600ms_backwards] items-center text-lg text-muted">
        Loading grades…
      </p>
      <div className="mt-10 grid gap-7 wide:grid-cols-2 wide:gap-10">
        <div className="h-105 animate-pulse rounded-2xl bg-card wide:order-2" />
        <div className="h-105 animate-pulse rounded-2xl bg-card" />
      </div>
    </div>
  );
}

class LoadError extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Message title="The grades didn't load">
        <p>Check your connection, then try again.</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="mt-5 h-11 rounded-full bg-fg px-6 font-semibold text-bg"
        >
          Try again
        </button>
      </Message>
    );
  }
}

function Content({ query }: { query: ResultsQuery }) {
  const db = useDb();
  const { search, who } = query;
  const resolution = useMemo(() => resolveSearch(db, search, who), [db, search, who]);

  switch (resolution.kind) {
    case "none":
      return (
        <Message title={search.trim() ? "We couldn't find that" : "Search for a course or professor"}>
          <Closest db={db} search={search} />
          <p>Try a course like CS 3345, or a professor&apos;s name.</p>
          <p className="mt-3">
            Classes with only a few students are left out, because privacy rules (FERPA) keep their
            grades from being shared.
          </p>
        </Message>
      );
    case "core":
      return <CoreClasses db={db} search={search} areaId={query.area} />;
    case "list":
      return <Browse resolution={resolution} search={search} />;
    default:
      // A fresh view per search, so nothing expanded or scrolled carries over.
      return <Groups key={`${search}|${who ?? ""}`} db={db} resolution={resolution} query={query} />;
  }
}

/** What they may have meant, if it looks like there's a typo. */
function Closest({ db, search }: { db: GradesDatabase; search: string }) {
  const closest = useMemo(() => suggestClosest(getSuggestionIndex(db), search), [db, search]);
  if (closest.length === 0) return null;
  return (
    <section aria-labelledby="closest" className="mt-5 mb-8">
      <h2 id="closest" className="pb-2">
        Did you mean
      </h2>
      <ul className="rounded-3xl border border-line bg-card p-2 text-left">
        {closest.map(({ label, kind, detail, search, who }) => (
          <li key={`${kind}:${who ?? label}`}>
            <Link
              to="/results"
              search={{ search, who }}
              className="flex min-h-12 items-center gap-2 rounded-2xl px-3.5 transition-colors hover:bg-raised"
            >
              <b className="shrink-0 text-fg">{label}</b> <span className="truncate">{detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const RELATED = 6;

/** The subject's biggest other courses. */
function relatedCourses(db: GradesDatabase, code: string) {
  const subject = code.split(" ")[0]!;
  const titles = new Map(getSuggestionIndex(db).map((entry) => [entry.label, entry.detail]));
  const items = db
    .getBiggestCourses(RELATED + 1, subject)
    .map((course) => ({ course, other: courseCode(course) }))
    .filter(({ other }) => other !== code)
    .slice(0, RELATED)
    .map(
      ({ course, other }): RelatedItem => ({
        key: other,
        title: other,
        subtitle: titles.get(other) ?? "",
        stats: aggregate([course]),
        query: { search: other },
      })
    );
  return { heading: `More ${subject} courses`, items };
}

/** Others who teach the course this professor has taught the most. */
function relatedProfessors(db: GradesDatabase, sections: Grades[], key: string) {
  const [own] = [...groupBy(sections, courseCode).values()].sort((a, b) => b.length - a.length);
  const { subject, catalogNumber } = own![0]!;
  const items = [...groupSectionsByProfessor(db.getSectionsByCourse(subject, catalogNumber))]
    .filter(([other]) => other !== key)
    .map(([other, theirs]): RelatedItem => {
      const name = newestName(theirs);
      return {
        key: other,
        title: name,
        subtitle: `${subject} ${catalogNumber}`,
        stats: aggregate(theirs),
        query: { search: name, who: other },
      };
    })
    .filter((item) => item.stats.graded > 0)
    .sort((a, b) => b.stats.students - a.stats.students)
    .slice(0, RELATED);
  return { heading: `Other ${subject} ${catalogNumber} professors`, items };
}

interface GroupsProps {
  db: GradesDatabase;
  resolution: Extract<Resolution, { kind: "course" | "professor" }>;
  query: ResultsQuery;
}

function Groups({ db, resolution, query }: GroupsProps) {
  const view = useMemo(() => {
    const { sections } = resolution;
    if (resolution.kind === "course") {
      return {
        title: resolution.code,
        subtitle: commonTitle(sections) ?? "",
        sharedWith: sharedCourses(sections),
        rating: null,
        groups: groupProfessors(db, sections),
        defaultPick: resolution.professor,
        noun: "professor",
        related: relatedCourses(db, resolution.code),
      };
    }
    const rating = findRating(db, sections);
    const groups = groupCourses(db, sections);
    return {
      title: resolution.name,
      subtitle: "",
      sharedWith: [],
      rating,
      groups,
      defaultPick: null,
      noun: "course",
      related: relatedProfessors(db, sections, resolution.key),
    };
  }, [db, resolution]);

  const semesters = useMemo(() => pastSemesters(resolution.sections), [resolution]);
  const semester = semesters.find((label) => label === query.semester) ?? null;
  const groups = useMemo(
    () => (semester ? groupsOf(view.groups, semester) : view.groups),
    [view, semester]
  );
  const subtitle = view.noun === "course" ? pluralize(groups.length, "course") : view.subtitle;

  return (
    <GroupsView
      {...view}
      groups={groups}
      subtitle={[subtitle, semester].filter(Boolean).join(" · ")}
      semesters={semesters}
      semester={semester}
      hasUpcoming={view.groups.some((g) => g.upcoming)}
      query={query}
      upcoming={db.upcomingSemester}
      narrowedTo={resolution.narrowed ? query.search : null}
    />
  );
}
