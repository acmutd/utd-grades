import { cn } from "@/lib/cn";
import type { Pitch } from "@/lib/pitch";
import { FACTS_SHOWN, type Fact } from "@/lib/recap";
import { semesterLabel } from "@/lib/stats";
import { Link } from "@tanstack/react-router";

const TILE = "flex h-full flex-col rounded-2xl bg-card px-3 py-4 wide:p-6";

/** Fun facts about the latest semester. */
export function Recap({ pitch }: { pitch: Pitch | null }) {
  if (pitch && !pitch.recap) return null;
  const recap = pitch?.recap;
  return (
    <section className="px-1 pt-16 wide:col-span-12 wide:pt-28">
      <h2 className="text-center text-[32px] leading-tight font-bold wide:text-[52px]">
        {recap ? `${semesterLabel(recap.semester)} recap` : "Semester recap"}
      </h2>
      <p className="mt-2 text-center text-balance text-muted wide:text-lg">
        {recap?.summary ?? "Adding up the grades."}
      </p>
      <ul className="mt-8 grid grid-cols-2 gap-2 wide:mt-10 wide:grid-cols-3 wide:gap-4">
        {recap
          ? recap.facts.map((fact) => (
              <li key={fact.label}>
                <FactTile fact={fact} />
              </li>
            ))
          : Array.from({ length: FACTS_SHOWN }, (_, i) => (
              <li key={i} aria-hidden className="h-44 animate-pulse rounded-2xl bg-card wide:h-48" />
            ))}
      </ul>
    </section>
  );
}

function FactTile({ fact: { label, value, detail, color, course } }: { fact: Fact }) {
  const content = (
    <>
      <span className="flex items-center gap-1.5 text-sm text-muted">
        <i aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
        {label}
      </span>
      <b className="mt-2 block text-[32px] leading-none font-bold tracking-tight tabular-nums wide:mt-3 wide:text-[52px]">
        {value}
      </b>
      <span className="mt-1.5 block text-sm text-pretty text-muted">{detail}</span>
      {course && (
        <span className="mt-auto block pt-4">
          <b className="block font-bold group-hover:underline">{course.code}</b>
          <span className="line-clamp-2 text-sm">{course.title}</span>
        </span>
      )}
    </>
  );
  if (!course) return <div className={TILE}>{content}</div>;
  return (
    <Link
      to="/results"
      search={{ search: course.search }}
      className={cn(TILE, "group transition duration-200 hover:-translate-y-0.5")}
    >
      {content}
    </Link>
  );
}
