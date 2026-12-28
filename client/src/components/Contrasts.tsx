import type { Contrast } from "@/lib/contrast";
import { cn } from "@/lib/cn";
import { GRADE_COLORS, formatPercent, semesterLabel } from "@/lib/stats";
import type { Semester } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export const CONTRASTS = 3;
const CARD = "h-54 rounded-2xl bg-card";

interface ContrastsProps {
  /** Null while they're being looked up. */
  contrasts: Contrast[] | null;
  upcoming: Semester | null;
}

/** Why to look a class up before taking it. */
export function Contrasts({ contrasts, upcoming }: ContrastsProps) {
  if (contrasts?.length === 0) return null;
  return (
    <section>
      <h2 className="text-2xl font-bold">Same class, different professor</h2>
      <p className="mt-1 mb-5 text-muted">
        How many students got an A with two professors{" "}
        {upcoming ? `teaching in ${semesterLabel(upcoming)}` : "of the same class"}.
      </p>
      <ul className="grid grid-cols-1 gap-3 wide:grid-cols-3">
        {contrasts
          ? contrasts.map(({ code, title, most, least }) => (
              <li key={code}>
                <Link
                  to="/results"
                  search={{ search: code }}
                  className={cn(
                    CARD,
                    "group flex animate-rise flex-col px-5 py-4.5 transition duration-200 hover:-translate-y-0.5 hover:bg-raised"
                  )}
                >
                  <span className="text-lg leading-tight font-bold">{code}</span>
                  <span className="truncate text-sm text-muted">{title}</span>
                  <Share label="One professor" share={most} />
                  <Share label="Another professor" share={least} />
                  <span className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-link">
                    See who
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              </li>
            ))
          : Array.from({ length: CONTRASTS }, (_, i) => (
              <li key={i} aria-hidden className={cn(CARD, "animate-pulse")} />
            ))}
      </ul>
    </section>
  );
}

function Share({ label, share }: { label: string; share: number }) {
  return (
    <span className="mt-3.5 block">
      <span className="flex items-baseline justify-between">
        <span className="text-sm">{label}</span>
        <span className="text-xl leading-none font-bold tabular-nums">
          {formatPercent(share)} <span className="text-sm font-semibold">A&apos;s</span>
        </span>
      </span>
      <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-line">
        <i
          className="block h-full origin-left animate-[widen_700ms_var(--ease-smooth)] rounded-full"
          style={{ width: `${share * 100}%`, background: GRADE_COLORS.A }}
        />
      </span>
    </span>
  );
}
