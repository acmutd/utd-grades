import { cn } from "@/lib/cn";
import { useState } from "react";

const COLORS = 8;
/** The colors repeat with other dashes, so that no two lines look the same until there are 32. */
const DASHES = ["0", "7 5", "2 5", "12 4 2 4"];

export const seriesColor = (i: number) => `var(--series-${(i % COLORS) + 1})`;
export const lineStyle = (i: number) => ({
  stroke: seriesColor(i),
  strokeDasharray: DASHES[Math.floor(i / COLORS) % DASHES.length]!,
});

interface Named {
  key: string;
  title: string;
}

/** Which one stands out: the one pointed at, or else the one that was pressed. */
export function useBroughtOut(groups: Named[]) {
  const [pressed, setPressed] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const broughtOut = [hovered, pressed].find((key) => groups.some((g) => g.key === key)) ?? null;
  return { broughtOut, legend: { groups, pressed, onPress: setPressed, onHover: setHovered } };
}

type LegendProps = ReturnType<typeof useBroughtOut>["legend"] & {
  /** For charts with bars instead of lines. */
  blocks?: boolean;
};

/** Everyone's name and color. Pressing or pointing at one brings it out. */
export function Legend({ groups, pressed, onPress, onHover, blocks = false }: LegendProps) {
  return (
    <div role="group" aria-label="Bring one out" className="mt-3 mb-4 flex flex-wrap gap-1.5">
      {groups.map(({ key, title }, i) => (
        <button
          key={key}
          type="button"
          aria-pressed={pressed === key}
          onClick={() => onPress(pressed === key ? null : key)}
          onPointerEnter={(event) => event.pointerType === "mouse" && onHover(key)}
          onPointerLeave={() => onHover(null)}
          className={cn(
            "flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm",
            pressed === key ? "border-fg font-semibold" : "border-line hover:bg-raised"
          )}
        >
          {blocks ? (
            <i className="size-3 shrink-0 rounded-[3px]" style={{ background: seriesColor(i) }} />
          ) : (
            <Swatch i={i} />
          )}
          {title}
        </button>
      ))}
    </div>
  );
}

export function Swatch({ i }: { i: number }) {
  return (
    <svg aria-hidden width="22" height="6" className="shrink-0">
      <line
        x1="1.5"
        x2="20.5"
        y1="3"
        y2="3"
        strokeWidth="3"
        strokeLinecap="round"
        {...lineStyle(i)}
      />
    </svg>
  );
}

/** How a line looks, depending on which one stands out. */
export function lineProps(key: string, broughtOut: string | null) {
  return {
    strokeWidth: broughtOut === key ? 3.5 : 2,
    strokeOpacity: broughtOut === null || broughtOut === key ? 1 : 0.15,
    strokeLinecap: "round" as const,
  };
}
