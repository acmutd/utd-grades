import type { ReactNode } from "react";
import type { GradeChartOptions } from "../lib/chartOptions";
import { hasColors } from "../lib/compare";
import { alignBars, gradeBars, type GradeBar } from "../lib/grades";
import { formatCount, formatPercent } from "../lib/stats";
import type { Chart, Compared } from "./describe";

/** The dark theme's colors, since Satori doesn't know the ones in styles.css. */
export const COLORS = {
  bg: "#1b1b1b",
  fg: "#ececec",
  muted: "#a9a9a9",
  line: "#3a3a3a",
  field: "#8c8c8c",
  average: "#505050",
  series: ["#4c9df5", "#f0813f", "#1cc4a5", "#e0a526", "#ea6ba0", "#a594f5", "#57c462", "#f07672"],
};

/** Room for the names of the grades, and for the numbers on the left. */
const NAMES = 40;
const AXIS = 72;
/** Above the highest bar, for its number. */
const NUMBER = 28;

interface GraphProps {
  series: Compared[];
  average: Compared | null;
  chart: Chart;
  width: number;
  height: number;
}

/** The same graph as on the page. */
export function Graph(props: GraphProps & { comparing: boolean }) {
  if (props.chart.type === "lines") return <Lines {...props} />;
  return props.comparing ? <Columns {...props} /> : <Bars {...props} />;
}

/** Satori can't write text inside of an SVG, so it goes on top. */
function Canvas({ width, height, labels, children }: { width: number; height: number; labels: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: "flex", position: "relative", width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {children}
      </svg>
      {labels}
    </div>
  );
}

interface LabelProps {
  /** The middle of it, or where it ends. */
  x: number;
  y: number;
  size: number;
  color?: string;
  bold?: boolean;
  end?: boolean;
  children: string;
}

function Label({ x, y, size, color = COLORS.fg, bold = false, end = false, children }: LabelProps) {
  const room = 200;
  return (
    <div
      style={{
        position: "absolute",
        left: end ? x - room : x - room / 2,
        top: y - size * 0.6,
        width: room,
        display: "flex",
        justifyContent: end ? "flex-end" : "center",
        fontSize: size,
        lineHeight: 1.2,
        color,
        fontWeight: bold ? 700 : 400,
      }}
    >
      {children}
    </div>
  );
}

/** A bar that's only round at the top. */
function bar(x: number, bottom: number, width: number, height: number, round: number): string {
  const r = Math.min(round, width / 2, height);
  const top = bottom - height;
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${bottom}Z`;
}

const readBars = ({ stats }: Compared, options: GradeChartOptions) => gradeBars(stats, options);

/** One professor's, course's or section's, with the average behind them. */
function Bars({ series, average, chart, width, height }: GraphProps) {
  const { unit } = chart.options;
  const bars = readBars(series[0]!, chart.options);
  const averages = average && readBars(average, chart.options);
  const usual = (key: string) => averages?.find((b) => b.key === key)?.share ?? 0;
  const top = Math.max(unit === "share" ? 0.2 : 1, ...bars.map((b) => Math.max(b[unit], usual(b.key))));
  const bottom = height - NAMES;
  const scale = (bottom - NUMBER) / top;
  const slot = width / bars.length;
  const inFront = averages ? 0.66 : 1;
  const own = (slot - 6) * inFront;
  const size = bars.length > 14 ? 20 : 24;
  return (
    <Canvas
      width={width}
      height={height}
      labels={bars.flatMap((b, i) => {
        const x = slot * (i + 0.5);
        return [
          <Label key={b.key} x={x} y={height - 16} size={size + 2}>
            {b.key}
          </Label>,
          b[unit] > 0 && (
            <Label
              key={`${b.key} number`}
              x={x}
              y={bottom - b[unit] * scale - 14}
              size={size - 2}
              color={averages ? COLORS.fg : COLORS.muted}
            >
              {unit === "share" ? formatPercent(b.share) : formatCount(b.count)}
            </Label>
          ),
        ];
      })}
    >
      {averages &&
        bars.map((b, i) => (
          <path key={b.key} d={bar(slot * i + 3, bottom, slot - 6, usual(b.key) * scale, 8)} fill={COLORS.average} />
        ))}
      {bars.map((b, i) => (
        <path key={b.key} d={bar(slot * (i + 0.5) - own / 2, bottom, own, b[unit] * scale, 8)} fill={b.fill} />
      ))}
      <line x1={0} x2={width} y1={bottom} y2={bottom} stroke={COLORS.muted} strokeWidth={2} />
    </Canvas>
  );
}

/** Thinner than this, and the grades take up two rows. */
const THINNEST = 6;
const FITS_NUMBER = 24;

/** Everyone's bars side by side for each grade, with the average behind them. */
function Columns({ series, average, chart, width: fullWidth, height }: GraphProps) {
  const aligned = alignBars(
    series.map((own) => readBars(own, chart.options)),
    average ? [readBars(average, chart.options)] : []
  );
  const all = aligned.slice(0, series.length);
  const usual = average && aligned.at(-1)!;
  const grades = all[0]!;
  const highest = grades.map((_, i) => Math.max(...aligned.map((bars) => bars[i]!.share)));

  const width = fullWidth - AXIS;
  const gap = 16;
  const getSlot = (perRow: number) => (width - gap * (perRow - 1)) / perRow / all.length;
  const perRow = getSlot(grades.length) >= THINNEST || grades.length <= 5 ? grades.length : Math.ceil(grades.length / 2);
  const slot = getSlot(perRow);
  const space = slot > 12 ? 4 : slot > 6 ? 2 : slot > 3 ? 1 : 0;
  const numbered = slot >= FITS_NUMBER;
  const rows = Array.from({ length: Math.ceil(grades.length / perRow) }, (_, row) => {
    const first = row * perRow;
    return { first, bars: grades.slice(first, first + perRow), top: Math.max(...highest.slice(first, first + perRow)) };
  });
  // All rows have the same scale.
  const above = numbered ? NUMBER : 12;
  const total = rows.reduce((sum, { top }) => sum + top, 0);
  const scale = Math.min(
    (height - rows.length * (NAMES + above)) / total,
    (height - NAMES - above) / Math.max(0.2, ...highest)
  );
  const step = Math.max(...highest) > 0.4 ? 0.2 : 0.1;
  const colored = hasColors(all.length);
  const fill = (i: number, { fill }: GradeBar) => (colored ? COLORS.series[i]! : fill);

  const placed = rows.map((row, i) => {
    const used = rows.slice(0, i + 1).reduce((sum, { top }) => sum + above + top * scale + NAMES, 0);
    const ticks = Array.from({ length: Math.floor(row.top / step + 1e-9) + 1 }, (_, tick) => tick * step);
    // Rows that are too low for all of their numbers only have the first.
    return { ...row, bottom: used - NAMES, ticks: step * scale < 22 ? ticks.slice(0, 1) : ticks };
  });
  const left = (i: number) => AXIS + (i % perRow) * (slot * all.length + gap);
  return (
    <Canvas
      width={fullWidth}
      height={height}
      labels={placed.flatMap(({ first, bars, bottom, ticks }) => [
        ...ticks.map((share) => (
          <Label key={`${first} ${share}`} x={AXIS - 14} y={bottom - share * scale} size={20} color={COLORS.muted} end>
            {formatPercent(share)}
          </Label>
        )),
        ...bars.map(({ key }, i) => (
          <Label key={key} x={left(i) + (slot * all.length) / 2} y={bottom + 22} size={26} bold>
            {key}
          </Label>
        )),
        ...(numbered
          ? bars.flatMap(({ key }, i) =>
              all.map((own, who) => {
                const { share } = own[first + i]!;
                return (
                  <Label
                    key={`${key} ${who}`}
                    x={left(i) + slot * (who + 0.5)}
                    y={bottom - share * scale - 12}
                    size={18}
                    color={isDimmed(chart, who) ? COLORS.muted : COLORS.fg}
                  >
                    {String(Math.round(share * 100))}
                  </Label>
                );
              })
            )
          : []),
      ])}
    >
      {placed.flatMap(({ first, bars, bottom, ticks }) => [
        ...ticks.map((share) => (
          <line
            key={`${first} ${share}`}
            x1={AXIS}
            x2={fullWidth}
            y1={bottom - share * scale}
            y2={bottom - share * scale}
            stroke={COLORS.line}
            strokeWidth={2}
          />
        )),
        ...bars.flatMap(({ key }, i) => [
          usual && (
            <path
              key={`${key} average`}
              d={bar(left(i) - 5, bottom, slot * all.length + 10, usual[first + i]!.share * scale, 6)}
              fill={COLORS.average}
            />
          ),
          ...all.map((own, who) => (
            <path
              key={`${key} ${who}`}
              d={bar(left(i) + slot * who + space / 2, bottom, slot - space, own[first + i]!.share * scale, 5)}
              fill={fill(who, own[first + i]!)}
              fillOpacity={isDimmed(chart, who) ? 0.25 : 1}
            />
          )),
          <line
            key={`${key} bottom`}
            x1={left(i) - 5}
            x2={left(i) + slot * all.length + 5}
            y1={bottom}
            y2={bottom}
            stroke={COLORS.muted}
            strokeWidth={2}
          />,
        ]),
      ])}
    </Canvas>
  );
}

const isDimmed = ({ broughtOut }: Chart, who: number) => broughtOut !== null && broughtOut !== who;

type Point = [x: number, y: number];

/** One curve for each, and a dashed one for the average. */
function Lines({ series, average, chart, width, height }: GraphProps) {
  const { options, broughtOut } = chart;
  const { unit } = options;
  const all = series.map((own) => readBars(own, options).map((b) => b[unit]));
  const usual = average && readBars(average, options).map((b) => b.share);
  const grades = readBars(series[0]!, options);
  const ticks = niceTicks(Math.max(...all.flat(), ...(usual ?? [])), unit === "share");
  const bottom = height - NAMES;
  const top = 14;
  const y = (value: number) => bottom - (value / ticks.at(-1)!) * (bottom - top);
  const inset = 28;
  const x = (i: number) => AXIS + inset + (i / (grades.length - 1)) * (width - AXIS - 2 * inset);
  const points = (values: number[]) => values.map((value, i): Point => [x(i), y(value)]);
  const colored = hasColors(all.length);
  const color = (i: number) => (colored ? COLORS.series[i]! : broughtOut === i ? COLORS.series[0]! : COLORS.muted);
  return (
    <Canvas
      width={width}
      height={height}
      labels={[
        ...ticks.map((tick) => (
          <Label key={tick} x={AXIS - 14} y={y(tick)} size={22} color={COLORS.muted} end>
            {unit === "share" ? formatPercent(tick) : formatCount(tick)}
          </Label>
        )),
        ...grades.map(({ key }, i) => (
          <Label key={key} x={x(i)} y={height - 16} size={24}>
            {key}
          </Label>
        )),
      ]}
    >
      {ticks.map((tick) => (
        <line
          key={tick}
          x1={AXIS}
          x2={width}
          y1={y(tick)}
          y2={y(tick)}
          stroke={tick === 0 ? COLORS.muted : COLORS.line}
          strokeWidth={2}
        />
      ))}
      {usual && (
        <path
          d={curve(points(usual))}
          fill="none"
          stroke={COLORS.field}
          strokeWidth={5}
          strokeDasharray="6 12"
          strokeLinecap="round"
        />
      )}
      {all.flatMap((values, i) => {
        const line = curve(points(values));
        const filled = broughtOut === i ? 0.18 : broughtOut === null && all.length <= 3 ? 0.1 : 0;
        return [
          filled > 0 && (
            <path key={`${i} area`} d={`${line}L${x(grades.length - 1)},${bottom}L${x(0)},${bottom}Z`} fill={color(i)} fillOpacity={filled} />
          ),
          <path
            key={i}
            d={line}
            fill="none"
            stroke={color(i)}
            strokeWidth={broughtOut === i ? 7 : colored ? 5 : 3}
            strokeOpacity={broughtOut === i ? 1 : broughtOut !== null ? 0.15 : colored ? 1 : 0.5}
            strokeLinecap="round"
          />,
        ];
      })}
    </Canvas>
  );
}

/** Five round numbers from 0 to the highest value or more, the same ones as Recharts has. */
export function niceTicks(highest: number, decimals: boolean): number[] {
  const rough = highest / 4;
  if (rough === 0) return [0, 1];
  const digits = Math.floor(Math.log10(rough)) + 1;
  const unit = 10 ** digits;
  const part = digits === 1 ? 0.1 : 0.05;
  const step = Math.ceil(rough / unit / part - 1e-9) * part * unit;
  const whole = decimals ? step : Math.ceil(step - 1e-9);
  return Array.from({ length: 5 }, (_, i) => Number((i * whole).toPrecision(12)));
}

/** A smooth line through the points that never goes above or below them, like Recharts' "monotone". */
export function curve(points: Point[]): string {
  const slope = (i: number) => (points[i + 1]![1] - points[i]![1]) / (points[i + 1]![0] - points[i]![0]);
  const last = points.length - 1;
  const inner = points.map((_, i) => {
    if (i === 0 || i === last) return 0;
    const [before, after] = [slope(i - 1), slope(i)];
    const [left, right] = [points[i]![0] - points[i - 1]![0], points[i + 1]![0] - points[i]![0]];
    const middle = (before * right + after * left) / (left + right);
    return (Math.sign(before) + Math.sign(after)) * Math.min(Math.abs(before), Math.abs(after), Math.abs(middle) / 2);
  });
  const tangents = inner.map((own, i) =>
    i === 0 ? (3 * slope(0) - inner[1]!) / 2 : i === last ? (3 * slope(last - 1) - inner[last - 1]!) / 2 : own
  );
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x},${y}`;
      const [fromX, fromY] = points[i - 1]!;
      const third = (x - fromX) / 3;
      return `C${fromX + third},${fromY + third * tangents[i - 1]!},${x - third},${y - third * tangents[i]!},${x},${y}`;
    })
    .join("");
}
