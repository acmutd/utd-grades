import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { Logo } from "./Logo";
import { SEARCH_BAR_ID, SearchBox } from "./SearchBox";

/** Fills the first screen. */
export function Hero() {
  const section = useRef<HTMLElement>(null);
  const scrollPast = () => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: section.current!.offsetHeight - 24, behavior: still ? "auto" : "smooth" });
  };
  // Clicking an empty search bar lists what can be searched for.
  const showExamples = () => {
    const searchBar = document.getElementById(SEARCH_BAR_ID)!;
    searchBar.focus();
    searchBar.click();
  };
  return (
    <section
      ref={section}
      className="relative flex min-h-svh flex-col items-center justify-center py-24 text-center"
    >
      <h1 className="flex items-center gap-[0.35em] text-[min(34px,9.4vw)] leading-none whitespace-nowrap font-light tracking-[0.055em] uppercase wide:text-[68px]">
        <Logo className="w-[1.35em] [view-transition-name:logo]" />
        <span className="flex flex-col items-end gap-2.5 wide:gap-3.5">
          <span className="[view-transition-name:name]">
            <b className="font-bold">UTD</b> Grades
          </span>{" "}
          <span className="text-[13px] font-normal text-muted wide:text-lg">
            by{" "}
            <a
              href="https://acmutd.co/development"
              className="relative font-bold transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 hover:text-fg hover:underline"
            >
              ACM Development
            </a>
          </span>
        </span>
      </h1>
      <p className="mt-6 text-lg text-balance text-muted wide:mt-8 wide:text-[22px]">
        See how students did in any given class. And it&apos;s <b className="font-bold">free, forever.</b>
      </p>
      <div className="mt-8 w-full max-w-[680px] text-left">
        <SearchBox size="large" />
      </div>
      <p className="mt-4 text-balance text-muted">
        Need to know what you can enter?{" "}
        <button type="button" onClick={showExamples} className="min-h-11 underline hover:text-fg">
          Pretty much anything.
        </button>
      </p>
      <button
        type="button"
        aria-label="Scroll down"
        onClick={scrollPast}
        className="absolute bottom-5 grid size-12 place-items-center rounded-full text-muted transition-colors hover:bg-card hover:text-fg"
      >
        <ChevronDown
          aria-hidden
          className="size-7 animate-[nudge_2s_ease-in-out_infinite] motion-reduce:animate-none"
        />
      </button>
    </section>
  );
}
