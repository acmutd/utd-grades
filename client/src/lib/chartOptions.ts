import type { BarOptions } from "./grades";
import type { Settings } from "./share";

/** How charts can look, with what each setting is called in links. The first is the default. */
export const CHART_SETTINGS = {
  type: ["bars", "lines"],
  letters: ["all", "whole"],
  /** Comparing has its own, since more grades take up a lot more space there. */
  compareLetters: ["whole", "all"],
  unit: ["share", "count"],
  /** Whether they add up. */
  running: ["off", "on"],
  /** Withdrawals, pass/fail and so on. */
  others: ["off", "on"],
  average: ["on", "off"],
} as const;

type Names = keyof typeof CHART_SETTINGS;
export type ChartSettings = { [Name in Names]: (typeof CHART_SETTINGS)[Name][number] };
export type ChartType = ChartSettings["type"];

export interface GradeChartOptions extends BarOptions {
  unit: ChartSettings["unit"];
}

interface ChartOf {
  comparing: boolean;
  /** Whether anyone in it has withdrawals, pass/fail and so on. */
  hasOthers: boolean;
}

/** They come after the grades, but aren't worse than an F, so a line can't go through them. */
export const canAddOthers = ({ type, running }: Pick<ChartSettings, "type" | "running">, hasOthers: boolean) =>
  hasOthers && running === "off" && type === "bars";

/** What a chart shows with these settings. Not all of them make sense for every chart. */
export function chartOptions(
  settings: Omit<ChartSettings, "average">,
  { comparing, hasOthers }: ChartOf
): GradeChartOptions {
  return {
    whole: settings[comparing ? "compareLetters" : "letters"] === "whole",
    // Numbers of students would only compare how many each of them has taught.
    unit: comparing ? "share" : settings.unit,
    running: settings.running === "on",
    others: settings.others === "on" && canAddOthers(settings, hasOthers),
  };
}

/** The settings in a link. Whatever it leaves out is at its default. */
export function readChartSettings(shared: Settings): ChartSettings {
  const entries = Object.entries(CHART_SETTINGS).map(([name, values]: [string, readonly string[]]) => [
    name,
    values.find((value) => value === shared.get(name)) ?? values[0],
  ]);
  return Object.fromEntries(entries) as ChartSettings;
}
