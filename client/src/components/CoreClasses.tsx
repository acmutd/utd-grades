import { cn } from "@/lib/cn";
import { CORE_AREAS, CORE_CATALOG, findCoreArea, getCoreCourses } from "@/lib/core";
import type { GradesDatabase } from "@utd-grades/db";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { courseItem, Items } from "./Browse";
import { ShareButton } from "./ShareButton";

interface CoreClassesProps {
  db: GradesDatabase;
  search: string;
  areaId: string | undefined;
}

/** The classes that count toward the core curriculum, one area at a time. */
export function CoreClasses({ db, search, areaId }: CoreClassesProps) {
  const area = findCoreArea(areaId);
  const items = useMemo(() => getCoreCourses(db, area).map(courseItem), [db, area]);

  return (
    <div className="mx-auto max-w-[820px] animate-rise px-4 py-7 wide:px-6 wide:py-10">
      <div className="flex items-start justify-between gap-5">
        <h1 className="text-[28px] leading-tight font-bold wide:text-4xl">Core classes</h1>
        <ShareButton />
      </div>
      <p className="mt-2 text-pretty text-muted">
        Every major needs some from each area. These are from the{" "}
        <a
          href={CORE_CATALOG.url}
          target="_blank"
          rel="noreferrer"
          className="text-link underline underline-offset-4"
        >
          {CORE_CATALOG.year} catalog
        </a>
        , so check yours if you started in another year.
      </p>
      <nav aria-label="Core areas" className="mt-6">
        <ul className="no-scrollbar flex gap-2 max-wide:-mx-4 max-wide:overflow-x-auto max-wide:px-4 wide:flex-wrap">
          {CORE_AREAS.map(({ id, name }) => (
            <li
              key={id}
              // Picked from a link, it could be out of view.
              ref={id === area.id ? (item) => item?.scrollIntoView({ block: "nearest", inline: "center" }) : undefined}
              className="shrink-0"
            >
              <Link
                to="/results"
                search={{ search, area: id }}
                replace
                resetScroll={false}
                aria-current={id === area.id ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center rounded-full px-4 text-sm transition-colors duration-200",
                  id === area.id ? "bg-fg font-semibold text-bg" : "bg-card hover:bg-raised"
                )}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Items
        key={area.id}
        heading={area.name}
        note={`${area.hours} credit hours needed.${
          area.id === "090" ? " Many classes from the other areas can count here too." : ""
        }`}
        items={items}
      />
    </div>
  );
}
