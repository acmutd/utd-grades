import { Footer } from "@/components/Footer";
import { Hero, Orbs } from "@/components/Hero";
import { MoreReasons } from "@/components/MoreReasons";
import { Reasons } from "@/components/Reasons";
import { ThemeMenu } from "@/components/ThemeMenu";
import { useDbIfReady } from "@/lib/db";
import { getPitch } from "@/lib/pitch";
import { useMouseDepth } from "@/lib/useMouseDepth";
import { useEffect, useMemo, useRef } from "react";

export function Landing() {
  const db = useDbIfReady();
  const page = useRef<HTMLDivElement>(null);
  useMouseDepth(page);
  const pitch = useMemo(() => db && getPitch(db), [db]);

  useEffect(() => {
    document.title = "UTD Grades";
    // Fetch the results page while the visitor is typing.
    void import("./Results");
  }, []);

  return (
    <div ref={page} className="relative flex min-h-dvh flex-col">
      <Orbs />
      <header className="absolute top-0 right-0 z-10 px-4 py-3 wide:px-6 wide:py-4">
        <ThemeMenu />
      </header>
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-5">
        <Hero />
        <Reasons pitch={pitch} upcoming={db?.upcomingSemester ?? null} />
        <MoreReasons pitch={pitch} />
      </main>
      <Footer />
    </div>
  );
}
