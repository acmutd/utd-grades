import { Card, CARD_GRID, CardPlaceholder } from "@/components/CourseCard";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { PartnerLinks } from "@/components/PartnerLinks";
import { SearchBox } from "@/components/SearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useDbIfReady } from "@/lib/db";
import { aggregate } from "@/lib/stats";
import { getSuggestionIndex } from "@/lib/suggest";
import type { GradesDatabase } from "@utd-grades/db";
import { useEffect, useMemo } from "react";

const POPULAR = 12;
const SHORTER_ON_PHONES = "max-sm:nth-[n+7]:hidden";

export function Landing() {
  const db = useDbIfReady();

  useEffect(() => {
    document.title = "UTD Grades";
    // Fetch the results page while the visitor is typing.
    void import("./Results");
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end px-4 py-3 wide:px-6 wide:py-4">
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-[1040px] flex-1 px-5 pb-16">
        <div className="flex flex-col items-center pt-[9vh] pb-[11vh]">
          <h1 className="mb-9 flex items-center gap-4 text-[34px] leading-none font-light tracking-[2px] wide:gap-5 wide:text-[52px] wide:tracking-[3px]">
            <Logo className="w-13 wide:w-17 [view-transition-name:logo]" />
            <span className="[view-transition-name:name]">
              <b className="font-bold">UTD</b> GRADES
            </span>
          </h1>
          <div className="w-full max-w-[620px]">
            <SearchBox size="large" />
          </div>
          <p className="mt-5 max-w-[34rem] text-center text-lg text-balance text-muted">
            See how students did in any given class at UT Dallas. It&apos;s free, forever.
          </p>
        </div>

        <PopularCourses db={db} />

        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold">More from ACM Dev</h2>
          <PartnerLinks />
        </section>
      </main>
      <Footer />
    </div>
  );
}

function PopularCourses({ db }: { db: GradesDatabase | null }) {
  const courses = useMemo(() => {
    if (!db) return null;
    const titles = new Map(getSuggestionIndex(db).map((entry) => [entry.label, entry.detail]));
    return db.getBiggestCourses(POPULAR).map((course) => {
      const code = `${course.subject} ${course.catalogNumber}`;
      return {
        key: code,
        title: code,
        subtitle: titles.get(code) ?? "",
        stats: aggregate([course]),
        query: { search: code },
      };
    });
  }, [db]);

  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold">Most taken courses</h2>
      <ul className={CARD_GRID}>
        {courses
          ? courses.map((item) => (
              <Card key={item.key} item={item} className={SHORTER_ON_PHONES} />
            ))
          : Array.from({ length: POPULAR }, (_, i) => (
              <CardPlaceholder key={i} className={SHORTER_ON_PHONES} />
            ))}
      </ul>
    </section>
  );
}
