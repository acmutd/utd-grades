import { useMediaQuery } from "@/lib/useMediaQuery";
import { usePreference } from "@/lib/usePreference";
import { ChartColumn, ChartSpline } from "lucide-react";
import { Segmented } from "../ui/segmented";

const TYPES = ["bars", "lines"] as const;
export type ChartType = (typeof TYPES)[number];
const OPTIONS = [
  { value: "bars", label: "Bars", icon: <ChartColumn className="size-4.5" aria-hidden /> },
  { value: "lines", label: "Lines", icon: <ChartSpline className="size-4.5" aria-hidden /> },
];
/** From here, the switch fits next to a long name and the card's other buttons. */
const ROOMY_QUERY = "(min-width: 68.75rem)";

/** How every chart of grades looks. It's one setting, so it stays the same from one card to the next. */
export function useChartType() {
  const [type, setType] = usePreference("type", TYPES, "bars");
  const roomy = useMediaQuery(ROOMY_QUERY);
  const control = (
    <Segmented
      small
      aria-label="Show as"
      value={type}
      onValueChange={(value) => setType(value as typeof type)}
      options={OPTIONS}
    />
  );
  // One of them is null: it's either at the top of the card, or right above the chart.
  return { type, atTop: roomy ? control : null, atChart: roomy ? null : control };
}
