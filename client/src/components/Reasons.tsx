import { cn } from "@/lib/cn";
import { POPULAR_SHOWN, TOTALS, type Example, type Pitch, type PopularClass } from "@/lib/pitch";
import { formatCount, formatGpa, formatPercent, gradeShares, semesterLabel } from "@/lib/stats";
import type { Semester } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { MiniBars } from "./charts/MiniBars";

export const CARD = "rounded-3xl p-6 wide:p-10";

interface ReasonsProps {
  /** Null while the data is loading. */
  pitch: Pitch | null;
  upcoming: Semester | null;
}

/** Why to use the site, each with real data. */
export function Reasons({ pitch, upcoming }: ReasonsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 wide:grid-cols-12">
      {(!pitch || pitch.example) && (
        <section
          className={cn(
            CARD,
            "grid grid-cols-1 items-center gap-7 bg-card wide:col-span-12 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] wide:gap-12"
          )}
        >
          <Heading title="More than just the average">
            See every grade students got in a class, with Rate My Professors scores for the people teaching it.
          </Heading>
          {pitch?.example ? (
            <ExampleCard example={pitch.example} />
          ) : (
            <div aria-hidden className="h-86 animate-pulse rounded-2xl bg-bg" />
          )}
        </section>
      )}

      <section className={cn(CARD, "bg-card wide:col-span-7")}>
        <Heading
          title={upcoming ? `${semesterLabel(upcoming)} is already here` : "Every professor, every class"}
        >
          {upcoming
            ? "See who's teaching next semester, and how their past classes went. These are the most popular courses."
            : "See everyone who has taught a class, and how it went."}
        </Heading>
        <ul className="mt-5.5">
          {pitch
            ? pitch.popular.map((item) => <PopularRow key={item.code} item={item} />)
            : Array.from({ length: POPULAR_SHOWN }, (_, i) => (
                <li key={i} aria-hidden className="h-18 animate-pulse border-t border-line" />
              ))}
        </ul>
      </section>

      <section className={cn(CARD, "flex flex-col bg-[#30c737] text-black wide:col-span-5")}>
        <h2 className="text-[26px] leading-tight font-bold text-balance wide:text-4xl">
          Real grades, not just opinions
        </h2>
        <p className="mt-2.5 text-pretty">
          Every number comes from actual UT Dallas classes, going back to {TOTALS.since}.
        </p>
        <p className="mt-auto pt-9 text-[84px] leading-[0.9] font-bold tracking-[-0.045em] wide:text-[132px]">
          {TOTALS.grades / 1e6}M
        </p>
        <p className="mt-3 font-semibold">
          grades from {formatCount(TOTALS.courses)}+ courses and {formatCount(TOTALS.professors)}+ professors
        </p>
      </section>
    </div>
  );
}

export function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-[26px] leading-tight font-bold text-balance wide:text-4xl">{title}</h2>
      <p className="mt-2.5 text-pretty text-muted">{children}</p>
    </div>
  );
}

function ExampleCard({ example }: { example: Example }) {
  const { code, title, stats, a } = example;
  const chart = useRef<HTMLSpanElement>(null);
  const seen = useSeen(chart);
  const facts = [
    { label: "Mean GPA", value: formatGpa(stats.mean) },
    { label: "Got an A", value: a !== null && formatPercent(a) },
    { label: "Students", value: formatCount(stats.students) },
  ];
  return (
    <Link
      to="/results"
      search={{ search: code }}
      className="block rounded-2xl bg-bg px-4 py-4.5 transition duration-200 hover:-translate-y-0.5 wide:px-6 wide:py-5.5"
    >
      <span className="block text-xl leading-tight font-bold">{code}</span>
      <span className="block truncate text-sm text-muted">{title}</span>
      <span ref={chart} className="mt-4.5 block h-35">
        {seen && <MiniBars stats={stats} className="h-35 gap-0.5" />}
      </span>
      <span aria-hidden className="mt-1 flex gap-0.5 text-xs text-muted">
        {gradeShares(stats).map(({ grade }) => (
          <span key={grade} className="flex-1 text-center">
            {grade}
          </span>
        ))}
      </span>
      <span className="mt-4.5 flex justify-between gap-4 border-t border-line pt-4">
        {facts.map(
          ({ label, value }) =>
            value && (
              <span key={label}>
                <b className="block text-2xl leading-tight font-bold tabular-nums">{value}</b>
                <span className="block text-sm text-muted">{label}</span>
              </span>
            )
        )}
      </span>
    </Link>
  );
}

function PopularRow({ item }: { item: PopularClass }) {
  return (
    <li className="border-t border-line">
      <Link
        to="/results"
        search={{ search: item.code }}
        className="group flex h-18 items-center justify-between gap-4"
      >
        <span className="min-w-0">
          <b className="block font-bold group-hover:underline">{item.code}</b>
          <span className="block truncate text-sm text-muted">{item.title}</span>
        </span>
        <span className="flex shrink-0 gap-3 text-right wide:gap-7">
          {/* Phones don't have room for both and the title. */}
          <span className="max-wide:hidden">
            <Figure value={item.students} label={item.students === 1 ? "student" : "students"} />
          </span>
          <Figure value={item.professors} label={item.professors === 1 ? "professor" : "professors"} />
        </span>
      </Link>
    </li>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <span className="min-w-15">
      <b className="block text-lg leading-tight font-bold tabular-nums wide:text-2xl">{formatCount(value)}</b>{" "}
      <span className="block text-xs text-muted">{label}</span>
    </span>
  );
}

/** Whether the element has been on screen, so that its animation is seen. */
export function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.3 }
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return seen;
}
