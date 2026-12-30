import { cn } from "@/lib/cn";
import { fitGrades } from "@/lib/compare";
import { gradeBars } from "@/lib/grades";
import { formatPercent, type Stats } from "@/lib/stats";
import { useWidth } from "@/lib/useWidth";
import { useState, type PointerEvent, type ReactNode } from "react";
import { ChartTooltip } from "./ChartTooltip";
import type { GradeChartOptions } from "./GradeChart";
import type { Series } from "./GradeLines";
import { AverageSwatch, hasColors, seriesColor } from "./series";

interface CompareColumnsProps {
  /** Best first. */
  series: Series[];
  average: { label: string; stats: Stats };
  options: GradeChartOptions;
  /** The key of the one that stands out. */
  broughtOut: string | null;
  onHover: (key: string | null) => void;
  /** Goes next to what the chart is about. */
  action: ReactNode;
}

const LABEL = "% who got each grade";
/** How wide a bar has to be for a number on it. */
const FITS_NUMBER = 13;
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

interface Pointed {
  own: number;
  grade: number;
  /** Where to show the tooltip. The first is from 0 to 1. */
  x: number;
  y: number;
}

/**
 * For each grade, everyone's bars next to each other, with a line for the average. The bars are always wide enough to
 * read: with more of them, the grades take up several rows. All rows have the same scale.
 */
export function CompareColumns({
  series,
  average,
  options,
  broughtOut,
  onHover,
  action,
}: CompareColumnsProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const all = series.map((own) => ({ ...own, bars: gradeBars(own.stats, options) }));
  const usual = gradeBars(average.stats, options);
  const highest = usual.map(({ share }, grade) =>
    Math.max(share, ...all.map(({ bars }) => bars[grade]!.share))
  );

  const { perRow, gap } = fitGrades(width, usual.length, all.length);
  const slot = (width - gap * (perRow - 1)) / perRow / all.length;
  const space = slot > 8 ? 2 : slot > 4 ? 1 : 0;
  const scale = (perRow === usual.length ? 224 : 170) / Math.max(0.2, ...highest);
  const colored = hasColors(all.length);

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
  function leave() {
    setPointed(null);
    onHover(null);
  }

  const who = pointed && all[pointed.own];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{LABEL}</p>
        {action}
      </div>
      <figure aria-label={LABEL}>
        <div ref={ref} aria-hidden className="relative" onPointerLeave={leave}>
          {width > 0 && (
            <div
              className="grid items-end gap-y-4"
              style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))`, columnGap: gap }}
            >
              {usual.map(({ key, share: usually }, grade) => (
                <div key={key}>
                  <div
                    className="relative flex border-b border-muted"
                    style={{ height: highest[grade]! * scale + 20 }}
                  >
                    {all.map(({ key: own, color, bars }, i) => (
                      <span
                        key={own}
                        className={cn(
                          "flex min-w-0 flex-1 flex-col justify-end transition-opacity duration-200",
                          broughtOut !== null && broughtOut !== own && "opacity-25"
                        )}
                        style={{ paddingInline: space / 2 }}
                        onPointerEnter={(event) => point(event, i, grade)}
                      >
                        {slot >= FITS_NUMBER && (
                          <span className="relative z-10 mx-auto bg-card text-[10px] leading-tight text-muted tabular-nums wide:text-[11px]">
                            {Math.round(bars[grade]!.share * 100)}
                          </span>
                        )}
                        <i
                          className="block rounded-t-[3px] transition-[height] duration-300 ease-out"
                          style={{
                            height: bars[grade]!.share * scale,
                            background: colored ? seriesColor(color) : bars[grade]!.fill,
                          }}
                        />
                      </span>
                    ))}
                    <i
                      className="pointer-events-none absolute inset-x-0 border-t-2 border-dotted border-fg"
                      style={{ bottom: usually * scale }}
                    />
                  </div>
                  {!colored && slot >= FITS_NUMBER && (
                    <div className="flex pt-0.5 text-[10px] text-muted tabular-nums">
                      {all.map(({ key: own }, i) => (
                        <span
                          key={own}
                          className={cn(
                            "min-w-0 flex-1 text-center",
                            broughtOut === own && "font-bold text-fg"
                          )}
                        >
                          {i + 1}
                        </span>
                      ))}
                    </div>
                  )}
                  <p
                    className={cn(
                      "pt-1 text-center font-semibold",
                      usual.length > 5 && perRow > 7 && "text-[13px]"
                    )}
                  >
                    {key}
                  </p>
                </div>
              ))}
            </div>
          )}
          {pointed && who && (
            <div
              className="pointer-events-none absolute z-20"
              // Over the bar, but never past the sides of the chart.
              style={{
                left: percent(pointed.x),
                top: pointed.y,
                transform: `translate(-${percent(pointed.x)}, -100%)`,
              }}
            >
              <ChartTooltip title={who.title}>
                {usual[pointed.grade]!.key}: {formatPercent(who.bars[pointed.grade]!.share)}
                <span className="flex items-center gap-2 opacity-75">
                  <AverageSwatch />
                  {average.label}: {formatPercent(usual[pointed.grade]!.share)}
                </span>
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
                <th>{average.label}</th>
              </tr>
            </thead>
            <tbody>
              {usual.map(({ key, share }, grade) => (
                <tr key={key}>
                  <th>{key}</th>
                  {all.map(({ key: own, bars }) => (
                    <td key={own}>{formatPercent(bars[grade]!.share)}</td>
                  ))}
                  <td>{formatPercent(share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
    </div>
  );
}
