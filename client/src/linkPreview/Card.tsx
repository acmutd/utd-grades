import { formatCount, formatGpa, GRADE_COLORS, gradeShares, type Stats } from "../lib/stats";
import type { CSSProperties, ReactNode } from "react";
import { hasColors } from "../lib/compare";
import { COLORS, Graph } from "./charts";
import type { Chart, Picture } from "./describe";

const { bg: BG, fg: FG, muted: MUTED, line: LINE } = COLORS;

/** The soft lights in the corners, like on the page. */
const GLOW = [
  "radial-gradient(circle at 0% 100%, #e1008740, #e1008700 42%)",
  "radial-gradient(circle at 100% 40%, #008cf133, #008cf100 45%)",
  "radial-gradient(circle at 12% 0%, #5200ff4d, #5200ff00 40%)",
].join(", ");

const oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

interface CardProps<P = Picture> {
  picture: P;
  logo: string;
}

/**
 * The picture in a link preview. It's drawn by Satori instead of a browser, which only knows inline styles and
 * flexbox, and needs `display: flex` on everything with several children.
 */
export function Card({ picture, logo }: CardProps) {
  switch (picture.kind) {
    case "grades":
      return <GradesCard picture={picture} logo={logo} />;
    case "compare":
      return <CompareCard picture={picture} logo={logo} />;
    case "courses":
      return <CoursesCard picture={picture} logo={logo} />;
    case "site":
      return <SiteCard logo={logo} />;
  }
}

function Frame({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "52px 64px 44px",
        backgroundColor: BG,
        backgroundImage: GLOW,
        color: FG,
        fontFamily: "Gilroy",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Footer({ logo, children }: { logo: string; children?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <img src={logo} width={44} height={44} style={{ marginRight: 16 }} />
        <span style={{ fontWeight: 700, marginRight: 9 }}>UTD</span>
        <span>GRADES</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", color: MUTED }}>{children}</div>
    </div>
  );
}

function MiniBars({ stats, height, gap, radius }: { stats: Stats; height: number; gap: number; radius: number }) {
  const tallest = Math.max(...stats.counts);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", width: "100%", height }}>
      {gradeShares(stats).map(({ grade, count, fill }) => (
        <div
          key={grade}
          style={{
            flex: 1,
            height: Math.max(3, (count / tallest) * height),
            margin: `0 ${gap / 2}px`,
            background: fill,
            borderRadius: `${radius}px ${radius}px 0 0`,
          }}
        />
      ))}
    </div>
  );
}

/** From about here, a course's name takes up two lines. */
const TWO_LINES = 42;

function GradesCard({ picture, logo }: CardProps<Extract<Picture, { kind: "grades" }>>) {
  const { name, subtitle, only, stats, chart, average } = picture;
  // Each extra line above it takes away from the graph, or its letters would end up on top of the logo.
  const extraLines = Number(Boolean(only)) + Number(subtitle.length > TWO_LINES);
  return (
    <Frame>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 800 }}>
          <div style={{ fontSize: name.length > 16 ? 60 : 92, fontWeight: 700, lineHeight: 1.1, ...oneLine }}>
            {name}
          </div>
          <div style={{ display: "block", fontSize: 36, lineHeight: 1.2, marginTop: 8, lineClamp: 2 }}>{subtitle}</div>
          {only && <div style={{ fontSize: 28, marginTop: 6, color: MUTED, ...oneLine }}>{only}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.1 }}>{formatGpa(stats.mean)}</div>
          <div style={{ fontSize: 30, marginTop: 8, color: MUTED }}>Mean GPA</div>
        </div>
      </div>

      <Graph
        comparing={false}
        series={[{ title: name, stats }]}
        average={average}
        chart={chart}
        width={INSIDE}
        height={310 - 40 * extraLines}
      />

      <Footer logo={logo}>
        <Keys chart={chart} average={average?.title} />
        <span style={{ marginLeft: 32 }}>{`${formatCount(stats.graded)} grades`}</span>
      </Footer>
    </Frame>
  );
}

/** What the graph is of, if it's not the usual, and what its gray bars or dashed line are. */
function Keys({ chart, average }: { chart: Chart; average?: string | undefined }) {
  const { running, unit } = chart.options;
  const unusual = running ? "This grade or better" : unit === "count" ? "Number of students" : null;
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 26 }}>
      {unusual && <span style={{ marginLeft: 32 }}>{unusual}</span>}
      {average && (
        <div style={{ display: "flex", alignItems: "center", marginLeft: 32 }}>
          <AverageSwatch chart={chart} />
          <span>{average}</span>
        </div>
      )}
    </div>
  );
}

function AverageSwatch({ chart }: { chart: Chart }) {
  if (chart.type === "bars") return <Swatch color={COLORS.average} />;
  return (
    <svg width={34} height={8} viewBox="0 0 34 8" style={{ marginRight: 12 }}>
      <line x1={3} x2={31} y1={4} y2={4} stroke={COLORS.field} strokeWidth={5} strokeDasharray="4 10" strokeLinecap="round" />
    </svg>
  );
}

const Swatch = ({ color }: { color: string }) => (
  <div style={{ width: 20, height: 20, marginRight: 14, borderRadius: 5, background: color }} />
);

/** How wide the card is, without the space around everything. */
const INSIDE = 1072;
const COMPARE_HEIGHT = 312;

/** Everyone in one graph. With too many for colors, there's no room for their names either. */
function CompareCard({ picture, logo }: CardProps<Extract<Picture, { kind: "compare" }>>) {
  const { heading, subtitle, compared, chart, average, showsAverage } = picture;
  const named = hasColors(compared.length);
  const rowHeight = Math.min(50, COMPARE_HEIGHT / (compared.length + 1));
  const row = { display: "flex", alignItems: "center", height: rowHeight, fontSize: rowHeight < 40 ? 25 : 29 };
  const mean = { display: "flex", flexGrow: 1, justifyContent: "flex-end", color: FG, fontWeight: 700 };
  return (
    <Frame>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: heading.length > 20 ? 54 : 72, fontWeight: 700, lineHeight: 1.1, ...oneLine }}>
          {heading}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, marginTop: 6, color: MUTED }}>
          <div style={{ width: 860, ...oneLine }}>{subtitle}</div>
          {named && <span>Mean GPA</span>}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", height: COMPARE_HEIGHT }}>
        <Graph
          comparing
          series={compared}
          average={showsAverage ? average : null}
          chart={chart}
          width={named ? 650 : INSIDE}
          height={COMPARE_HEIGHT}
        />
        {named && (
          <div style={{ display: "flex", flexDirection: "column", width: 384 }}>
            {compared.map(({ title, stats }, i) => (
              <div key={title} style={row}>
                <Swatch color={COLORS.series[i]!} />
                <div style={{ width: 268, ...oneLine }}>{title}</div>
                <div style={mean}>{formatGpa(stats.mean)}</div>
              </div>
            ))}
            <div style={{ ...row, color: MUTED }}>
              {showsAverage && <AverageSwatch chart={chart} />}
              <span>{average.title}</span>
              <div style={mean}>{formatGpa(average.stats.mean)}</div>
            </div>
          </div>
        )}
      </div>

      <Footer logo={logo}>
        <Keys chart={chart} average={!named && showsAverage ? average.title : undefined} />
        {!named && <span style={{ marginLeft: 32 }}>{`${compared.length} compared`}</span>}
      </Footer>
    </Frame>
  );
}

function CoursesCard({ picture, logo }: CardProps<Extract<Picture, { kind: "courses" }>>) {
  const { heading, subtitle, courses } = picture;
  return (
    <Frame>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: heading.length > 20 ? 54 : 72, fontWeight: 700, lineHeight: 1.1, ...oneLine }}>
          {heading}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, marginTop: 6, color: MUTED }}>
          <span>{subtitle}</span>
          <span>Mean GPA</span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, margin: "14px 0 18px" }}>
        {courses.map(({ code, title, stats }) => (
          <div
            key={code}
            style={{ display: "flex", alignItems: "center", height: 66, borderTop: `2px solid ${LINE}`, fontSize: 32 }}
          >
            <div style={{ width: 200, fontWeight: 700 }}>{code}</div>
            <div style={{ width: 570, fontSize: 28, ...oneLine }}>{title}</div>
            <div style={{ display: "flex", width: 170, marginLeft: 32 }}>
              <MiniBars stats={stats} height={42} gap={2} radius={2} />
            </div>
            <div style={{ display: "flex", flexGrow: 1, justifyContent: "flex-end", fontWeight: 700 }}>
              {formatGpa(stats.mean)}
            </div>
          </div>
        ))}
      </div>

      <Footer logo={logo} />
    </Frame>
  );
}

function SiteCard({ logo }: { logo: string }) {
  return (
    <Frame style={{ justifyContent: "center", alignItems: "center", padding: 0, position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <img src={logo} width={150} height={150} style={{ marginRight: 40 }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 104, lineHeight: 1.1, letterSpacing: 5 }}>
            <span style={{ fontWeight: 700, marginRight: 30 }}>UTD</span>
            <span>GRADES</span>
          </div>
          <div style={{ display: "flex", fontSize: 28, letterSpacing: 2, color: MUTED }}>
            <span style={{ marginRight: 10 }}>BY</span>
            <span style={{ fontWeight: 700 }}>ACM DEVELOPMENT</span>
          </div>
        </div>
      </div>
      <div style={{ fontSize: 36, marginTop: 48, color: MUTED }}>See how students did in any given class.</div>
      <div style={{ position: "absolute", left: 0, bottom: 0, display: "flex", width: "100%", height: 20 }}>
        {Object.values(GRADE_COLORS).map((color) => (
          <div key={color} style={{ flex: 1, background: color }} />
        ))}
      </div>
    </Frame>
  );
}
