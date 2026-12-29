import { cn } from "@/lib/cn";
import { TO_TRY_SHOWN, type OutOf100, type Pitch } from "@/lib/pitch";
import { formatCount } from "@/lib/stats";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { CARD, Heading, useSeen } from "./Reasons";
import { SearchBox } from "./SearchBox";

/** The biggest subjects, by students. */
const SUBJECTS = [
  ["CS", "Computer Science"],
  ["BIOL", "Biology"],
  ["CHEM", "Chemistry"],
  ["MATH", "Mathematics"],
  ["PHYS", "Physics"],
  ["ACCT", "Accounting"],
  ["PSY", "Psychology"],
  ["FIN", "Finance"],
  ["MECH", "Mechanical Engineering"],
  ["MKT", "Marketing"],
  ["ECON", "Economics"],
  ["EE", "Electrical Engineering"],
] as const;

const QUESTIONS = [
  {
    question: "Why can't I find my class?",
    answer:
      "Classes with only a few students are left out, because privacy rules (FERPA) keep their grades from being shared.",
  },
  {
    question: "How does Best match work?",
    answer:
      "It scores each professor on the things you picked, and each one counts the same. Professors with only a few grades or reviews are pulled toward the average, so one unusual class can't put them on top.",
  },
  {
    question: "Does it cost anything?",
    answer: "No. It's free, and you don't need an account.",
  },
];

/** More to look at, below the main reasons. */
export function MoreReasons({ pitch }: { pitch: Pitch | null }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 wide:grid-cols-12">
      {pitch?.outOf100.length !== 0 && <WholeClass classes={pitch?.outOf100 ?? null} />}

      <section className="px-1 py-12 wide:col-span-8 wide:py-16 wide:col-start-3">
        <h2 className="mb-4 text-[26px] leading-tight font-bold wide:text-4xl">Questions</h2>
        {QUESTIONS.map(({ question, answer }) => (
          <details key={question} className="group border-t border-line last:border-b">
            <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
              {question}
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-[60ch] animate-[fade-in_250ms] pb-5 text-pretty text-muted">{answer}</p>
          </details>
        ))}
      </section>

      <section className={cn(CARD, "bg-card wide:col-span-12")}>
        <div className="mx-auto max-w-[620px]">
          <h2 className="mb-6 text-center text-[26px] leading-tight font-bold text-balance wide:text-4xl">
            Look up your next class
          </h2>
          <SearchBox size="large" repeated />
        </div>
        <h3 className="mt-8 mb-4 text-center text-muted">Or browse by subject</h3>
        <ul className="grid grid-cols-2 gap-2 wide:grid-cols-4">
          {SUBJECTS.map(([code, name]) => (
            <li key={code}>
              <Link
                to="/results"
                search={{ search: code }}
                className="block h-full rounded-2xl bg-bg px-4 py-3.5 transition duration-200 hover:-translate-y-0.5 hover:bg-raised"
              >
                <b className="block text-lg leading-tight font-bold">{code}</b>
                <span className="block text-sm text-muted">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Pick a class to see how it went for 100 of its students. */
function WholeClass({ classes }: { classes: OutOf100[] | null }) {
  const [picked, setPicked] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const seen = useSeen(panel);
  const shown = classes?.[picked];
  return (
    <section
      className={cn(
        CARD,
        "grid grid-cols-1 gap-7 bg-card wide:col-span-12 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] wide:gap-12"
      )}
    >
      <div className="flex flex-col">
        <Heading title="Don't just ask one friend">
          They can tell you how it went for them. Pick a class to see how it went for everyone.
        </Heading>
        <div role="group" aria-label="Class" className="mt-auto grid grid-cols-2 gap-2 pt-6">
          {classes
            ? classes.map(({ code, title }, i) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={i === picked}
                  onClick={() => setPicked(i)}
                  className={cn(
                    "min-w-0 rounded-2xl px-4 py-3 text-left transition duration-200",
                    i === picked ? "bg-fg text-bg" : "bg-bg hover:bg-raised"
                  )}
                >
                  <b className="block font-bold">{code}</b>
                  <span className={cn("block truncate text-sm", i !== picked && "text-muted")}>{title}</span>
                </button>
              ))
            : Array.from({ length: TO_TRY_SHOWN }, (_, i) => (
                <div key={i} aria-hidden className="h-17 animate-pulse rounded-2xl bg-bg" />
              ))}
        </div>
      </div>
      <div ref={panel} aria-live="polite">
        {shown ? (
          <Squares key={shown.code} outOf100={shown} seen={seen} />
        ) : (
          <div aria-hidden className="h-65 animate-pulse rounded-2xl bg-bg" />
        )}
      </div>
    </section>
  );
}

/** One square for each of 100 students, colored by grade. */
function Squares({ outOf100: { code, graded, letters }, seen }: { outOf100: OutOf100; seen: boolean }) {
  return (
    <Link
      to="/results"
      search={{ search: code }}
      className="block rounded-2xl bg-bg p-4 transition duration-200 hover:-translate-y-0.5 wide:p-6"
    >
      <span className="mb-3.5 flex flex-wrap justify-between gap-x-4 text-sm text-muted">
        <span>
          Out of every 100 in <b className="font-semibold text-fg">{code}</b>
        </span>
        <span>{formatCount(graded)} grades</span>
      </span>
      <span aria-hidden className="grid grid-cols-10 gap-1 wide:grid-cols-20 wide:gap-1.5">
        {letters
          .flatMap(({ fill, count }) => Array.from({ length: count }, () => fill))
          .map((fill, i) => (
            <i
              key={i}
              className={cn("aspect-square rounded-[5px]", seen ? "animate-pop-in" : "opacity-0")}
              style={{ background: fill, animationDelay: `${i * 4}ms`, animationFillMode: "backwards" }}
            />
          ))}
      </span>
      <span className="mt-4.5 flex justify-between gap-2">
        {letters.map(({ letter, fill, count }) => (
          <span key={letter}>
            <b className="block text-2xl leading-tight font-bold tabular-nums">{count}</b>
            <span className="flex items-center gap-1.5 text-sm text-muted">
              <i aria-hidden className="size-2.5 rounded-[3px]" style={{ background: fill }} />
              <span>
                <span className="max-wide:sr-only">got {"AF".includes(letter) ? "an" : "a"} </span>
                {letter}
              </span>
            </span>
          </span>
        ))}
      </span>
    </Link>
  );
}
