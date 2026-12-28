import { CONTRASTS, Contrasts } from "@/components/Contrasts";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";
import { SearchBox } from "@/components/SearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import { findContrasts, type Contrast } from "@/lib/contrast";
import { useDbIfReady } from "@/lib/db";
import type { GradesDatabase } from "@utd-grades/db";
import { useEffect, useState } from "react";

export function Landing() {
  const db = useDbIfReady();
  const contrasts = useContrasts(db);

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
        <div className="flex flex-col items-center pt-[7vh] pb-[10vh] text-center">
          <h1 className="flex items-center gap-4 text-[34px] leading-none font-light tracking-[2px] wide:gap-5 wide:text-[52px] wide:tracking-[3px]">
            <Logo className="w-13 [view-transition-name:logo] wide:w-17" />
            <span className="[view-transition-name:name]">
              <b className="font-bold">UTD</b> GRADES
            </span>
          </h1>
          <p className="mt-6 mb-7 text-xl font-semibold text-balance wide:text-2xl">
            Find the right professor before you register
          </p>
          <div className="w-full max-w-[620px] text-left">
            <SearchBox size="large" />
          </div>
          <p className="mt-5 text-balance text-muted">
            Over 2 million real grades from UT Dallas. Free, forever.
          </p>
        </div>

        <Contrasts contrasts={contrasts} upcoming={db?.upcomingSemester ?? null} />
      </main>
      <Footer />
    </div>
  );
}

// Kept for when they come back to this page.
let found: Contrast[] | null = null;
const AMONG = 30;

function useContrasts(db: GradesDatabase | null) {
  const [contrasts, setContrasts] = useState(found);
  useEffect(() => {
    if (!db || found) return;
    const abort = new AbortController();
    void findContrasts(db, CONTRASTS, AMONG, abort.signal).then((result) => {
      if (abort.signal.aborted) return;
      found = result;
      setContrasts(result);
    });
    return () => abort.abort();
  }, [db]);
  return contrasts;
}
