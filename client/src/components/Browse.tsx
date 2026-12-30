import { commonTitle } from "@/lib/courses";
import type { Resolution } from "@/lib/resolveSearch";
import { aggregate, formatGpa, pluralize } from "@/lib/stats";
import type { Grades } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { MiniBars } from "./charts/MiniBars";
import { ShareButton } from "./ShareButton";
import { Pager, usePager } from "./ui/pager";

const PER_PAGE = 10;

export interface Item {
  key: string;
  title: string;
  subtitle: string | null;
  sections: Grades[];
  query: { search: string; who?: string };
}

export function courseItem({ code, sections }: { code: string; sections: Grades[] }): Item {
  return { key: code, title: code, subtitle: commonTitle(sections), sections, query: { search: code } };
}

interface BrowseProps {
  resolution: Extract<Resolution, { kind: "list" }>;
  search: string;
}

/** For searches that match several courses or professors: pick which one you meant. */
export function Browse({ resolution, search }: BrowseProps) {
  const professors = resolution.professors.map(
    ({ key, name, sections }): Item => ({
      key,
      title: name,
      subtitle: null,
      sections,
      query: { search: name, who: key },
    })
  );
  const courses = resolution.courses.map(courseItem);

  // Whoever searched for a subject is after its courses.
  const lists = [
    <Items key={`p:${search}`} heading="Professors" items={professors} shareAs="professors" />,
    <Items key={`c:${search}`} heading="Courses" items={courses} />,
  ];

  return (
    <div className="mx-auto max-w-[820px] animate-rise px-4 py-7 wide:px-6 wide:py-10">
      <div className="flex items-start justify-between gap-5">
        <h1 className="text-[28px] leading-tight font-bold wide:text-4xl">Results for “{search}”</h1>
        <ShareButton />
      </div>
      {resolution.subject ? lists.reverse() : lists}
    </div>
  );
}

/** A list of courses or professors to pick from. */
interface ItemsProps {
  heading: string;
  note?: string;
  items: Item[];
  /** What shared links call its page, if there are several lists. */
  shareAs?: string;
}

export function Items({ heading, note, items, shareAs }: ItemsProps) {
  const { visible, pager } = usePager(items, PER_PAGE, (item) => item.key, undefined, shareAs);
  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="mb-2.5">
        <h2 className="text-[17px] font-semibold">
          {heading} <span className="font-normal text-muted">({items.length})</span>
        </h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </div>
      <ul className="border-b border-line">
        {visible.map((item) => (
          <BrowseRow key={item.key} item={item} />
        ))}
      </ul>
      <Pager {...pager} />
    </section>
  );
}

function BrowseRow({ item }: { item: Item }) {
  const stats = aggregate(item.sections);
  return (
    <li className="border-t border-line">
      <Link
        to="/results"
        search={item.query}
        className="group grid grid-cols-[minmax(0,1fr)_60px_44px] items-center gap-3 py-3 wide:grid-cols-[minmax(0,1fr)_90px_52px] wide:px-2"
      >
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-semibold group-hover:text-link">
            {item.title}
          </span>
          {item.subtitle && <span className="line-clamp-2 text-sm wide:line-clamp-1">{item.subtitle}</span>}
          <span className="block text-sm text-muted">
            {stats.students > 0 ? pluralize(stats.students, "student") : "No past grades"}
          </span>
        </span>
        <MiniBars stats={stats} />
        <span className="text-right text-[17px] font-semibold tabular-nums">
          <span className="sr-only">Mean GPA </span>
          {formatGpa(stats.mean)}
        </span>
      </Link>
    </li>
  );
}
