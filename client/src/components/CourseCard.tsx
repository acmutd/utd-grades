import { cn } from "@/lib/cn";
import { formatCount, formatGpa, type Stats } from "@/lib/stats";
import { Link } from "@tanstack/react-router";
import { MiniBars } from "./charts/MiniBars";

export interface CardItem {
  key: string;
  title: string;
  subtitle: string;
  stats: Stats;
  query: { search: string; who?: string };
}

/** Links to a course or professor, with the shape of their grades. */
export function Card({ item, className }: { item: CardItem; className?: string }) {
  const { title, subtitle, stats, query } = item;
  return (
    <li className={className}>
      <Link
        to="/results"
        search={query}
        className={cn("group flex flex-col rounded-2xl bg-card px-5 py-4 transition duration-200 hover:-translate-y-0.5 hover:bg-raised", CARD_HEIGHT)}
      >
        <span className="truncate text-lg font-bold group-hover:text-link">{title}</span>
        <span className="truncate text-sm text-muted">{subtitle}</span>
        <MiniBars stats={stats} className="mt-auto h-14" />
        <span className="mt-2.5 flex justify-between text-sm">
          <span>
            <b className="font-semibold">{formatGpa(stats.mean)}</b> mean GPA
          </span>
          <span className="text-muted">{formatCount(stats.students)} students</span>
        </span>
      </Link>
    </li>
  );
}

const CARD_HEIGHT = "h-44";

export function CardPlaceholder({ className }: { className?: string }) {
  return <li aria-hidden className={cn("animate-pulse rounded-2xl bg-card", CARD_HEIGHT, className)} />;
}

export const CARD_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 wide:grid-cols-3";
