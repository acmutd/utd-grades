import { formatCount, formatGpa, GRADE_COLORS, gradeShares, type Stats } from "../lib/stats";
import type { CSSProperties, ReactNode } from "react";
import { gradeBars } from "../lib/grades";
import type { Compared, Picture } from "./describe";

const FG = "#ececec";
const MUTED = "#a9a9a9";
const LINE = "#3a3a3a";
/** The dark theme's --average and --series colors, since Satori doesn't know the ones in styles.css. */
export const AVERAGE_COLOR = "#505050";
export const SERIES_COLORS = [
  "#4c9df5",
  "#f0813f",
  "#1cc4a5",
  "#e0a526",
  "#ea6ba0",
  "#a594f5",
  "#57c462",
  "#f07672",
];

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
        background: "#1b1b1b",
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
      <div style={{ color: MUTED }}>{children}</div>
    </div>
  );
}

function Bars({ stats, height, gap, radius }: { stats: Stats; height: number; gap: number; radius: number }) {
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

function GradesCard({ picture, logo }: CardProps<Extract<Picture, { kind: "grades" }>>) {
  const { name, subtitle, only, stats } = picture;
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

      <div style={{ display: "flex", flexDirection: "column" }}>
        {/* Shorter to make room for the extra line. */}
        <Bars stats={stats} height={only ? 190 : 240} gap={8} radius={8} />
        <div style={{ display: "flex", marginTop: 8 }}>
          {gradeShares(stats).map(({ grade }) => (
            <div
              key={grade}
              style={{ display: "flex", flex: 1, justifyContent: "center", fontSize: 26, color: MUTED }}
            >
              {grade}
            </div>
          ))}
        </div>
      </div>

      <Footer logo={logo}>{`${formatCount(stats.graded)} grades`}</Footer>
    </Frame>
  );
}

const COMPARE_HEIGHT = 306;
const COMPARE_WIDTH = 620;

/** Like the graph on the page: everyone's bars side by side for each grade, with the average behind them. */
function CompareCard({ picture, logo }: CardProps<Extract<Picture, { kind: "compare" }>>) {
  const { heading, subtitle, compared, more, average } = picture;
  const getBars = ({ stats }: Compared) => gradeBars(stats, { whole: true, running: false, others: false });
  const all = compared.map(getBars);
  const usual = getBars(average);
  const tallest = Math.max(...[...all, usual].flat().map(({ share }) => share));
  const barsHeight = COMPARE_HEIGHT - 44;
  const height = (share: number) => Math.max(3, (share / tallest) * barsHeight);
  const rows = [...compared.map((own, i) => ({ ...own, color: SERIES_COLORS[i] })), { ...average, color: AVERAGE_COLOR }];
  const rowHeight = Math.min(50, COMPARE_HEIGHT / rows.length);
  const gap = compared.length > 4 ? 3 : 5;
  return (
    <Frame>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: heading.length > 20 ? 54 : 72, fontWeight: 700, lineHeight: 1.1, ...oneLine }}>
          {heading}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, marginTop: 6, color: MUTED }}>
          <div style={{ width: 860, ...oneLine }}>{subtitle}</div>
          <span>Mean GPA</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", height: COMPARE_HEIGHT }}>
        <div style={{ display: "flex", justifyContent: "space-between", width: COMPARE_WIDTH }}>
          {usual.map(({ key, share }, grade) => (
            <div key={key} style={{ display: "flex", flexDirection: "column", width: COMPARE_WIDTH / usual.length - 14 }}>
              <div
                style={{
                  display: "flex",
                  position: "relative",
                  alignItems: "flex-end",
                  height: barsHeight,
                  padding: "0 5px",
                  borderBottom: `2px solid ${MUTED}`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: height(share),
                    background: AVERAGE_COLOR,
                    borderRadius: "6px 6px 0 0",
                  }}
                />
                {all.map((bars, i) => (
                  <div
                    key={i}
                    style={{
                      // Or the average would be in front.
                      position: "relative",
                      flex: 1,
                      height: height(bars[grade]!.share),
                      margin: `0 ${gap / 2}px`,
                      background: SERIES_COLORS[i],
                      borderRadius: "4px 4px 0 0",
                    }}
                  />
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "center", fontSize: 28, fontWeight: 700, marginTop: 8 }}>
                {key}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 404 }}>
          {rows.map(({ title, stats, color }) => (
            <div
              key={title}
              style={{ display: "flex", alignItems: "center", height: rowHeight, fontSize: rowHeight < 40 ? 25 : 29 }}
            >
              <div style={{ width: 20, height: 20, marginRight: 14, borderRadius: 5, background: color }} />
              <div style={{ width: 280, color: color === AVERAGE_COLOR ? MUTED : FG, ...oneLine }}>{title}</div>
              <div style={{ display: "flex", flexGrow: 1, justifyContent: "flex-end", fontWeight: 700 }}>
                {formatGpa(stats.mean)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Footer logo={logo}>{more > 0 ? `and ${more} more` : ""}</Footer>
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
              <Bars stats={stats} height={42} gap={2} radius={2} />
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
