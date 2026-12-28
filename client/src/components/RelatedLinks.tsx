import { Link } from "@tanstack/react-router";
import type { Stats } from "@/lib/stats";

export interface RelatedItem {
  key: string;
  title: string;
  subtitle: string;
  stats: Stats;
  query: { search: string; who?: string };
}

/** Where to go next, in as little room as possible. */
export function RelatedLinks({ heading, items }: { heading: string; items: RelatedItem[] }) {
  return (
    <section className="mt-10 border-t border-line pt-8 wide:mt-14 wide:pt-10">
      <h2 className="mb-3.5 text-xl font-bold">{heading}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ key, title, subtitle, stats, query }) => (
          <li key={key}>
            <Link
              to="/results"
              search={query}
              title={subtitle}
              className="group flex h-11 items-center gap-2 rounded-full bg-card px-4 transition-colors hover:bg-raised"
            >
              <span className="font-semibold group-hover:text-link">{title}</span>
              <span className="text-sm text-muted">{stats.median ?? "—"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
