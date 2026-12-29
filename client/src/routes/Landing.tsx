import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { MoreReasons } from "@/components/MoreReasons";
import { Reasons } from "@/components/Reasons";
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
    <div className="relative flex min-h-dvh flex-col">
      <header className="absolute top-0 right-0 z-10 px-4 py-3 wide:px-6 wide:py-4">
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-5 pb-16">
        <Hero />
        <Reasons pitch={pitch} upcoming={db?.upcomingSemester ?? null} />
        <MoreReasons pitch={pitch} />
      </main>
      <Footer />
    </div>
  );
}
