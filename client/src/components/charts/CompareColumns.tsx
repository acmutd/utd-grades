import type { GradeChartOptions } from "@/lib/chartOptions";
import { cn } from "@/lib/cn";
import { fitGrades, hasColors } from "@/lib/compare";
import { alignBars, barName, gradeBars } from "@/lib/grades";
import { formatPercent, type Stats } from "@/lib/stats";
import { useWidth } from "@/lib/useWidth";
import { motion } from "motion/react";
import { useEffect, useEffectEvent, useState, type PointerEvent } from "react";
import { ChartTooltip } from "./ChartTooltip";
import type { Series } from "./GradeLines";
import { AverageSwatch, seriesColor } from "./series";

interface CompareColumnsProps {
  /** Best first. */
  series: Series[];
  average: { label: string; stats: Stats } | null;
  options: GradeChartOptions;
  /** The key of the one that stands out. */
  broughtOut: string | null;
  onHover: (key: string | null) => void;
}

const LABEL = "Share who got each grade";
/** Room for the percentages on the left. */
const AXIS = 34;
/** How wide a bar has to be for a number on it. */
const FITS_NUMBER = 13;
/** Bars make room when someone's added, and trade places when the order changes. */
const SLIDE = "transition-[left,width,opacity]";
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

interface Pointed {
  own: number;
  grade: number;
  /** Where to show the tooltip. The first is from 0 to 1. */
  x: number;
  y: number;
}

/**
 * For each grade, everyone's bars next to each other, with the average behind them in gray. The bars are always wide enough to
 * read: with more of them, the grades take up several rows. All rows have the same scale.
 */
export function CompareColumns({
  series,
  average,
  options,
  broughtOut,
  onHover,
}: CompareColumnsProps) {
  const [ref, fullWidth] = useWidth<HTMLDivElement>();
  const width = Math.max(0, fullWidth - AXIS);
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const aligned = alignBars(
    series.map(({ stats }) => gradeBars(stats, options)),
    average ? [gradeBars(average.stats, options)] : []
  );
  const all = series.map((own, i) => ({ ...own, bars: aligned[i]! }));
  const usual = average && aligned.at(-1)!;
  const grades = aligned[0]?.map(({ key }) => key) ?? [];
  const highest = grades.map((_, grade) =>
    Math.max(usual?.[grade]!.share ?? 0, ...all.map(({ bars }) => bars[grade]!.share))
  );

  const { perRow, gap } = fitGrades(width, grades.length, all.length);
  const slot = (width - gap * (perRow - 1)) / perRow / all.length;
  const space = slot > 8 ? 2 : slot > 4 ? 1 : 0;
  const scale = (perRow === grades.length ? 224 : 170) / Math.max(0.2, ...highest);
  const colored = hasColors(all.length);
  const step = Math.max(...highest) > 0.4 ? 0.2 : 0.1;
  /** The percentages next to a row of grades, up to its highest bar. */
  const ticks = (first: number) => {
    const top = Math.max(...highest.slice(first, first + perRow));
    return Array.from({ length: Math.floor(top / step + 1e-9) + 1 }, (_, i) => i * step);
  };

  function point(event: PointerEvent, own: number, grade: number) {
    const box = ref.current!.getBoundingClientRect();
    const bar = event.currentTarget.getBoundingClientRect();
    setPointed({
      own,
      grade,
      x: (bar.left + bar.width / 2 - box.left) / box.width,
      y: bar.top - box.top,
    });
    onHover(all[own]!.key);
  }
  function clear() {
    setPointed(null);
    onHover(null);
  }
  // Lifting a finger also counts as leaving. What was tapped stays, until something else is.
  const handleTapElsewhere = useEffectEvent((event: Event) => {
    if (pointed && !ref.current!.contains(event.target as Node)) clear();
  });
  useEffect(() => {
    document.addEventListener("pointerdown", handleTapElsewhere);
    return () => document.removeEventListener("pointerdown", handleTapElsewhere);
  }, []);

  const who = pointed && all[pointed.own];
  return (
    <div>
      <figure aria-label={LABEL}>
        <div
          ref={ref}
          aria-hidden
          className="relative"
          onPointerLeave={(event) => event.pointerType === "mouse" && clear()}
        >
          {width > 0 && (
            <div
              className="grid items-end gap-y-4"
              style={{
                gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))`,
                columnGap: gap,
                paddingLeft: AXIS,
              }}
            >
              {grades.map((key, grade) => (
                <motion.div key={key} layout="position">
                  <div
                    className="relative border-b border-muted transition-[height] duration-300 ease-out"
                    style={{ height: highest[grade]! * scale + 20 }}
                  >
                    {grade % perRow === 0 &&
                      ticks(grade).map((share) => (
                        <span
                          key={share}
                          className="pointer-events-none absolute left-0 border-t border-line"
                          style={{ bottom: share * scale, width }}
                        >
                          <span className="absolute right-full mr-2 -translate-y-1/2 text-xs leading-none text-muted tabular-nums">
                            {formatPercent(share)}
                          </span>
                        </span>
                      ))}
                    {usual && (
                      <i
                        className="pointer-events-none absolute bottom-0 origin-bottom animate-[grow_500ms_var(--ease-smooth)] rounded-t-[4px] bg-(--average) transition-[height] duration-300 ease-out"
                        style={{ insetInline: -gap / 4, height: usual[grade]!.share * scale }}
                      />
                    )}
                    {all.map(({ key: own, color, bars }, i) => (
                      <span
                        key={own}
                        className={cn(
                          "absolute bottom-0 flex h-full flex-col justify-end duration-300 ease-out",
                          SLIDE,
                          broughtOut !== null && broughtOut !== own && "opacity-25"
                        )}
                        style={{ left: slot * i, width: slot, paddingInline: space / 2 }}
                        onPointerEnter={(event) => point(event, i, grade)}
                      >
                        {slot >= FITS_NUMBER && (
                          <span className="relative z-10 mx-auto animate-[fade-in_300ms_200ms_backwards] text-[10px] leading-tight tabular-nums wide:text-[11px]">
                            {Math.round(bars[grade]!.share * 100)}
                          </span>
                        )}
                        <i
                          className="block origin-bottom animate-[grow_500ms_var(--ease-smooth)] rounded-t-[3px] transition-[height,background-color] duration-300 ease-out"
                          style={{
                            height: bars[grade]!.share * scale,
                            background: colored ? seriesColor(color) : bars[grade]!.fill,
                          }}
                        />
                      </span>
                    ))}
                  </div>
                  {!colored && (
                    <div className="relative mt-0.5 h-3.5 text-[10px] text-muted tabular-nums">
                      {all.map(({ key: own }, i) => (
                        <span
                          key={own}
                          className={cn(
                            "absolute text-center duration-300 ease-out",
                            SLIDE,
                            broughtOut === own && "font-bold text-fg"
                          )}
                          style={{ left: slot * i, width: slot }}
                        >
                          {/* With thin bars, there's only room for some. */}
                          {(slot >= FITS_NUMBER || i === 0 || (i + 1) % 5 === 0) && i + 1}
                        </span>
                      ))}
                    </div>
                  )}
                  <p
                    className={cn(
                      "pt-1 text-center font-semibold",
                      grades.length > 5 && perRow > 7 && "text-[13px]"
                    )}
                  >
                    {key}
                  </p>
                </motion.div>
              ))}
            </div>
          )}
          {pointed && who && (
            <div
              className="pointer-events-none absolute z-20 animate-[fade-in_150ms]"
              // Over the bar, but never past the sides of the chart.
              style={{
                left: percent(pointed.x),
                top: pointed.y,
                transform: `translate(-${percent(pointed.x)}, -100%)`,
              }}
            >
              <ChartTooltip title={who.title}>
                {barName(grades[pointed.grade]!, options)}: {formatPercent(who.bars[pointed.grade]!.share)}
                {average && usual && (
                  <span className="flex items-center gap-2 opacity-75">
                    <AverageSwatch bar />
                    {average.label}: {formatPercent(usual[pointed.grade]!.share)}
                  </span>
                )}
              </ChartTooltip>
            </div>
          )}
        </div>
        <div className="sr-only">
          <table>
            <caption>{LABEL}</caption>
            <thead>
              <tr>
                <th>Grade</th>
                {all.map(({ key, title }) => (
                  <th key={key}>{title}</th>
                ))}
                {average && <th>{average.label}</th>}
              </tr>
            </thead>
            <tbody>
              {grades.map((key, grade) => (
                <tr key={key}>
                  <th>{key}</th>
                  {all.map(({ key: own, bars }) => (
                    <td key={own}>{formatPercent(bars[grade]!.share)}</td>
                  ))}
                  {usual && <td>{formatPercent(usual[grade]!.share)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
    </div>
  );
}
