import { useMediaQuery } from "@/lib/useMediaQuery";
import { usePreference } from "@/lib/usePreference";
import { ChartColumn, ChartSpline } from "lucide-react";
import type { ReactNode } from "react";
import { IconSwitch } from "../ui/icon-switch";

const TYPES = ["bars", "lines"] as const;
export type ChartType = (typeof TYPES)[number];
const ICONS = [
  <ChartColumn key="bars" className="size-4.5" aria-hidden />,
  <ChartSpline key="lines" className="size-4.5" aria-hidden />,
] as [ReactNode, ReactNode];
/** From here, the switch fits next to a long name and the card's other buttons. */
const ROOMY_QUERY = "(min-width: 68.75rem)";

/** How every chart of grades looks. It's one setting, so it stays the same from one card to the next. */
export function useChartType() {
  const [type, setType] = usePreference("type", TYPES, "bars");
  const roomy = useMediaQuery(ROOMY_QUERY);
  const control = (
    <IconSwitch
      aria-label="Show as lines"
      title={type === "lines" ? "Show as bars" : "Show as lines"}
      on={type === "lines"}
      onChange={(on) => setType(on ? "lines" : "bars")}
      icons={ICONS}
    />
  );
  // One of them is null: it's either at the top of the card, or right above the chart.
  return { type, atTop: roomy ? control : null, atChart: roomy ? null : control };
}
