import { cn } from "@/lib/cn";
import type { Pitch, YearShare } from "@/lib/pitch";
import { PRIORITIES } from "@/lib/rank";
import { formatPercent, GRADE_COLORS } from "@/lib/stats";
import { usePriorities } from "@/lib/usePriorities";
import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useRef } from "react";
import { CARD, Heading, useSeen } from "./Reasons";
import { SearchBox } from "./SearchBox";

/** The biggest subjects, by students. */
const SUBJECTS = [
  ["CS", "Computer Science"],
  ["BIOL", "Biology"],
  ["CHEM", "Chemistry"],
  ["MATH", "Mathematics"],
  ["PHYS", "Physics"],
  ["ACCT", "Accounting"],
  ["PSY", "Psychology"],
  ["FIN", "Finance"],
  ["MECH", "Mechanical Engineering"],
  ["MKT", "Marketing"],
  ["ECON", "Economics"],
  ["EE", "Electrical Engineering"],
] as const;

const QUESTIONS = [
  {
    question: "Why can't I find my class?",
    answer:
      "Classes with only a few students are left out, because privacy rules (FERPA) keep their grades from being shared.",
  },
  {
    question: "How does Best match work?",
    answer:
      "It scores each professor on the things you picked, and each one counts the same. Professors with only a few grades or reviews are pulled toward the average, so one unusual class can't put them on top.",
  },
  {
    question: "Does it cost anything?",
    answer: "No. It's free, and you don't need an account.",
  },
];

/** More to look at, below the main reasons. */
export function MoreReasons({ pitch }: { pitch: Pitch | null }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 wide:grid-cols-12">
      <WhatMatters />
      <OverTheYears years={pitch?.years ?? null} />

      <section className="px-1 py-12 wide:col-span-8 wide:py-16 wide:col-start-3">
        <h2 className="mb-4 text-[26px] leading-tight font-bold wide:text-4xl">Questions</h2>
        {QUESTIONS.map(({ question, answer }) => (
          <details key={question} className="group border-t border-line last:border-b">
            <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
              {question}
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-[60ch] animate-[fade-in_250ms] pb-5 text-pretty text-muted">{answer}</p>
          </details>
        ))}
      </section>

      <section className={cn(CARD, "bg-card wide:col-span-12")}>
        <div className="mx-auto max-w-[620px]">
          <h2 className="mb-6 text-center text-[26px] leading-tight font-bold text-balance wide:text-4xl">
            Look up your next class
          </h2>
          <SearchBox size="large" repeated />
        </div>
        <h3 className="mt-8 mb-4 text-center text-muted">Or browse by subject</h3>
        <ul className="grid grid-cols-2 gap-2 wide:grid-cols-4">
          {SUBJECTS.map(([code, name]) => (
            <li key={code}>
              <Link
                to="/results"
                search={{ search: code }}
                className="block h-full rounded-2xl bg-bg px-4 py-3.5 transition duration-200 hover:-translate-y-0.5 hover:bg-raised"
              >
                <b className="block text-lg leading-tight font-bold">{code}</b>
                <span className="block text-sm text-muted">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Sets the same thing as the options on the results page, so what's picked here is used there. */
function WhatMatters() {
  const [chosen, choose] = usePriorities();
  return (
    <section className={cn(CARD, "flex flex-col bg-card wide:col-span-5")}>
      <Heading title="Pick what matters to you">
        Professors are ranked by what you care about. Your picks are saved for when you search.
      </Heading>
      <div role="group" aria-label="What matters to you" className="mt-auto grid gap-2 pt-6">
        {PRIORITIES.map(({ key, label }) => {
          const on = chosen.has(key);
          const Icon = on ? Check : Plus;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => choose(key, !on)}
              className={cn(
                "flex h-13 items-center justify-between rounded-2xl px-4.5 font-semibold transition duration-200",
                on ? "bg-fg text-bg" : "bg-bg hover:bg-raised"
              )}
            >
              {label}
              <Icon className="size-5" aria-hidden />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function OverTheYears({ years }: { years: YearShare[] | null }) {
  const chart = useRef<HTMLDivElement>(null);
  const seen = useSeen(chart);
  const first = years?.[0];
  const last = years?.at(-1);
  const highest = Math.max(...(years ?? []).map((y) => y.a));
  return (
    <section className={cn(CARD, "flex flex-col bg-card wide:col-span-7")}>
      <Heading title="See how grades change over time">
        {first && last
          ? `${formatPercent(last.a)} of letter grades at UTD were A's in Fall ${last.year}. In Fall ${
              first.year
            }, it was ${formatPercent(first.a)}.`
          : "How many letter grades at UTD were A's, year by year."}
      </Heading>
      <div ref={chart} className="mt-auto pt-6">
        {years && seen ? (
          <ol aria-label="Share of A's each fall" className="flex h-55 gap-1.5 wide:gap-2.5">
            {years.map(({ year, a }) => (
              <li
                key={year}
                className="flex flex-1 flex-col justify-end text-center text-xs tabular-nums wide:text-sm"
              >
                <span className="mb-1 font-semibold">{formatPercent(a)}</span>
                <i
                  aria-hidden
                  className="origin-bottom animate-[grow_600ms_var(--ease-smooth)] rounded-t-md"
                  style={{ height: `${(a / highest) * 75}%`, background: GRADE_COLORS.A }}
                />
                <span className="mt-1.5 text-muted">
                  <span className="sr-only">Fall {year}</span>
                  <span aria-hidden>&rsquo;{String(year).slice(2)}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div aria-hidden className="h-55 animate-pulse rounded-2xl bg-bg" />
        )}
      </div>
    </section>
  );
}
