import { cn } from "@/lib/cn";
import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { Logo } from "./Logo";
import { SEARCH_BAR_ID, SearchBox } from "./SearchBox";

/** Like the ones on acmutd.co, with its colors. At the edges, so they're never behind the text. */
const ORBS = [
  { depth: 0.04, colors: "#9900e1, #5200ff", place: "top-[24%] -left-14 size-24 wide:-left-20 wide:size-36 min-[75rem]:-left-16 min-[75rem]:size-44" },
  { depth: 0.05, colors: "#e10087, #ad00ff", place: "-bottom-10 left-[10%] size-28 wide:-bottom-20 wide:left-[13%] wide:size-56" },
  { depth: 0.035, colors: "#008cf1, #00ecec", place: "top-[9%] left-[48%] size-12 wide:top-[16%] wide:right-6 wide:left-auto wide:size-20 min-[75rem]:top-[20%] min-[75rem]:right-[9%] min-[75rem]:size-28" },
  { depth: 0.06, colors: "#ea5400, #ffc700", place: "-right-14 bottom-[9%] size-28 wide:-right-20 wide:bottom-[8%] wide:size-40 min-[75rem]:-right-14 min-[75rem]:bottom-[14%] min-[75rem]:size-48" },
  { depth: 0.025, colors: "#56e100, #00eac0", place: "top-[11%] left-[23%] size-7 wide:top-[13%] wide:left-[21%] wide:size-14" },
];

/** Trails the mouse a bit. See useMouseDepth. */
const FOLLOWS = "transition-transform duration-1000 ease-out";
const FLOATS = "animate-[float_9s_ease-in-out_infinite] motion-reduce:animate-none";

export function Orbs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-1 h-svh overflow-hidden">
      {ORBS.map(({ depth, colors, place }, i) => (
        <span key={colors} data-depth={depth} className={cn("absolute", FOLLOWS, place)}>
          <i
            className={cn(
              "block size-full rounded-full shadow-[inset_-0.6rem_-0.8rem_2rem_#0000004d,inset_0.4rem_0.4rem_1.2rem_#ffffff2e]",
              FLOATS
            )}
            style={{ backgroundImage: `linear-gradient(98deg, ${colors})`, animationDelay: `${i * -2.1}s` }}
          />
        </span>
      ))}
    </div>
  );
}

/** ACM UTD's mascot. The legs are black, so the light behind it is what makes them visible in the dark. */
function Peechi() {
  return (
    <span
      data-depth={0.02}
      className={cn("pointer-events-none absolute right-0 bottom-full -mb-1 w-17 wide:right-1 wide:-mb-2 wide:w-34", FOLLOWS)}
    >
      <img
        src={`${import.meta.env.BASE_URL}peechi.webp`}
        width={350}
        height={400}
        alt="Peechi, ACM's mascot"
        className={cn(
          "h-auto w-full drop-shadow-[0_0_1.1rem_#ffffff80] light:drop-shadow-[0_0.5rem_0.8rem_#00000026]",
          FLOATS
        )}
      />
    </span>
  );
}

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
      <div className="relative">
        <Peechi />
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
                className="relative font-bold after:absolute after:-inset-x-2 after:-inset-y-3 hover:underline hover:decoration-link"
              >
                <span className="text-brand">ACM Development</span>
              </a>
            </span>
          </span>
        </h1>
      </div>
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
