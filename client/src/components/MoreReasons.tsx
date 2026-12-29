import { cn } from "@/lib/cn";
import { useMediaQuery, WIDE_QUERY } from "@/lib/useMediaQuery";
import { TO_TRY_SHOWN, type OutOf100, type Pitch } from "@/lib/pitch";
import { formatCount } from "@/lib/stats";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { CARD, Heading, useSeen } from "./Reasons";
import { Recap } from "./Recap";
import { SearchBox } from "./SearchBox";

/** What to search for: core classes, then the biggest subjects, by students. */
const SUBJECTS = [
  ["Core", "For every major"],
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
    question: "Where do the grades come from?",
    answer: "From UT Dallas. For each section, they show how many students got each grade.",
  },
  {
    question: "When are new grades added?",
    answer: "Once we receive them, which is usually a few months after the semester ends.",
  },
  {
    question: "Why can't I find my class?",
    answer:
      "Classes with only a few students are left out, because privacy rules (FERPA) keep their grades from being shared.",
  },
  {
    question: "Can I see who's teaching next semester?",
    answer:
      "Yes, once the schedule is out. They're listed first when you look up a class, but they can still change.",
  },
  {
    question: "How does Best match work?",
    answer:
      "It ranks professors by the things you pick, like grades or reviews. Ones with only a few grades or reviews are pulled toward the average.",
  },
  {
    question: "Where do the professor ratings come from?",
    answer:
      "From Rate My Professors. We match professors by name, so a rating can be missing if the names don't line up.",
  },
  {
    question: "Do withdrawals count toward the mean GPA?",
    answer: "No, only letter grades do. Withdrawals are shown separately.",
  },
  {
    question: "Does it cost anything?",
    answer: "No. It's free, and you don't need an account.",
  },
  {
    question: "What if I find a mistake?",
    answer: "Let us know by opening an issue on GitHub. The link is at the bottom of the page.",
  },
];

/** More to look at, below the main reasons. */
export function MoreReasons({ pitch }: { pitch: Pitch | null }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 wide:grid-cols-12">
      {pitch?.outOf100.length !== 0 && <WholeClass classes={pitch?.outOf100 ?? null} />}

      {/* The rest isn't in cards, and has centered headings, to set it apart from the reasons. */}
      <Recap pitch={pitch} />

      <section className="px-1 pt-16 wide:col-span-12 wide:pt-28">
        <h2 className="text-center text-[32px] leading-tight font-bold wide:text-[52px]">Questions</h2>
        <Questions />
      </section>

      <section className="py-20 text-center wide:col-span-12 wide:py-32">
        <h2 className="mb-7 text-[32px] leading-tight font-bold text-balance wide:text-[52px]">
          Look up your next class
        </h2>
        <div className="mx-auto max-w-[680px] text-left">
          <SearchBox size="large" repeated />
        </div>
        <h3 className="mt-9 mb-4 text-muted">Or browse by subject</h3>
        <ul className="mx-auto flex max-w-[860px] flex-wrap justify-center gap-2">
          {SUBJECTS.map(([code, name]) => (
            <li key={code}>
              <Link
                to="/results"
                search={{ search: code }}
                className="flex h-11 items-center gap-2 rounded-full bg-card px-4.5 text-sm transition-colors duration-200 hover:bg-raised"
              >
                <b className="font-bold">{code}</b>
                <span className="text-muted max-wide:sr-only">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** All of them at once where there's room. On phones, only the questions, until one is tapped. */
function Questions() {
  const wide = useMediaQuery(WIDE_QUERY);
  if (wide) {
    return (
      <dl className="mt-12 grid grid-cols-3 gap-x-14 gap-y-12">
        {QUESTIONS.map(({ question, answer }) => (
          <div key={question}>
            <dt className="text-lg leading-snug font-bold text-balance">{question}</dt>
            <dd className="mt-2 text-pretty text-muted">{answer}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <div className="mt-5 border-b border-line">
      {QUESTIONS.map(({ question, answer }) => (
        <details key={question} className="group border-t border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
            {question}
            <Plus className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden />
          </summary>
          <p className="pb-5 text-pretty text-muted">{answer}</p>
        </details>
      ))}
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
        <div role="group" aria-label="Class" className="no-scrollbar mt-auto flex gap-2 pt-5 max-wide:-mx-6 max-wide:overflow-x-auto max-wide:px-6 wide:grid wide:grid-cols-2 wide:pt-6">
          {classes
            ? classes.map(({ code, title }, i) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={i === picked}
                  onClick={() => setPicked(i)}
                  className={cn(
                    "relative min-w-0 rounded-full px-4 text-left whitespace-nowrap transition duration-200 max-wide:h-11 max-wide:shrink-0 wide:rounded-2xl wide:py-3",
                    i === picked ? "bg-fg text-bg" : "bg-bg hover:bg-raised"
                  )}
                >
                  <b className="block font-bold">{code}</b>
                  <span className={cn("block truncate text-sm max-wide:sr-only", i !== picked && "text-muted")}>{title}</span>
                </button>
              ))
            : Array.from({ length: TO_TRY_SHOWN }, (_, i) => (
                <div key={i} aria-hidden className="h-11 animate-pulse rounded-full bg-bg max-wide:w-24 max-wide:shrink-0 wide:h-17 wide:rounded-2xl" />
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
