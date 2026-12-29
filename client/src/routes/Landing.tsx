import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { MoreReasons } from "@/components/MoreReasons";
import { Reasons } from "@/components/Reasons";
import { SearchBox } from "@/components/SearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useDbIfReady } from "@/lib/db";
import { getPitch } from "@/lib/pitch";
import { useEffect, useMemo } from "react";

export function Landing() {
  const db = useDbIfReady();
  const pitch = useMemo(() => db && getPitch(db), [db]);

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
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-5">
        <div className="pt-[7vh] pb-[10vh] text-center">
          <h1 className="mb-9 flex items-center justify-center gap-4 text-[34px] leading-none font-light tracking-[2px] wide:mb-11 wide:gap-6 wide:text-[64px] wide:tracking-[3.5px]">
            <Logo className="w-13 [view-transition-name:logo] wide:w-21" />
            <span className="[view-transition-name:name]">
              <b className="font-bold">UTD</b> GRADES
            </span>
          </h1>
          <div className="mx-auto max-w-[620px] text-left">
            <SearchBox size="large" />
          </div>
          <p className="mt-5 text-muted">Search by course, professor, section or semester. It&apos;s free.</p>
        </div>

        <Reasons pitch={pitch} upcoming={db?.upcomingSemester ?? null} />
        <MoreReasons pitch={pitch} />

        <section className="py-[11vh] text-center">
          <h2 className="mb-7 text-[32px] leading-tight font-bold text-balance wide:text-[52px]">
            Look up your next class
          </h2>
          <div className="mx-auto max-w-[620px] text-left">
            <SearchBox size="large" repeated />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
