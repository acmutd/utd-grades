import { CHART_SETTINGS, type ChartType } from "@/lib/chartOptions";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { usePreference } from "@/lib/usePreference";
import { ChartColumn, ChartSpline } from "lucide-react";
import type { ReactNode } from "react";
import { FlipSwitch } from "../ui/flip-switch";

const ICONS = [
  <ChartColumn key="bars" className="size-4.5" aria-hidden />,
  <ChartSpline key="lines" className="size-4.5" aria-hidden />,
] as [ReactNode, ReactNode];
/** From here, the switch fits next to a long name and the card's other buttons. */
const ROOMY_QUERY = "(min-width: 68.75rem)";

/** How every chart of grades looks. It's one setting, so it stays the same from one card to the next. */
export const useSavedChartType = () =>
  usePreference<ChartType>("type", CHART_SETTINGS.type, CHART_SETTINGS.type[0]);

/** The same, with the switch to change it. */
export function useChartType() {
  const [type, setType] = useSavedChartType();
  const roomy = useMediaQuery(ROOMY_QUERY);
  const control = (
    <FlipSwitch
      aria-label="Show as lines"
      title={type === "lines" ? "Show as bars" : "Show as lines"}
      on={type === "lines"}
      onChange={(on) => setType(on ? "lines" : "bars")}
      options={ICONS}
    />
  );
  // One of them is null: it's either at the top of the card, or right above the chart.
  return { type, atTop: roomy ? control : null, atChart: roomy ? null : control };
}
