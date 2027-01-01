import type { Fact, Recap } from "../lib/recap";
import { formatCount, GRADE_COLORS, gradeShares, semesterLabel, type Stats } from "../lib/stats";
import type { CSSProperties, ReactNode } from "react";

// Drawn by Satori, like the pictures in link previews: see ../linkPreview/Card.tsx for what that means.

const DARK = "#0a0a0a";
const LIGHT = "#fafafa";
const SITE = "utdgrades.com";

export interface Logos {
  white: string;
  black: string;
}

/** Portrait is for Instagram, wide is for LinkedIn. */
export type Shape = "portrait" | "wide";
export const SIZES: Record<Shape, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  wide: { width: 1200, height: 627 },
};

/** Which text is easier to read on a color. */
function textOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(color.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.18 ? "#111111" : "#ffffff";
}

interface PageProps {
  shape: Shape;
  background: string;
  logos: Logos;
  /** Next to the logo, at the top. */
  corner?: string;
  style?: CSSProperties;
  children: ReactNode;
}

function Page({ shape, background, logos, corner, style, children }: PageProps) {
  const color = background === DARK ? LIGHT : textOn(background);
  const portrait = shape === "portrait";
  const logo = portrait ? 60 : 44;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        padding: portrait ? 80 : "48px 60px",
        background,
        color,
        fontFamily: "Gilroy",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: portrait ? 38 : 28,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <img
            src={color === "#111111" ? logos.black : logos.white}
            width={logo}
            height={logo}
            style={{ marginRight: logo / 3 }}
          />
          <span style={{ fontWeight: 700 }}>{SITE}</span>
        </div>
        <span>{corner}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, ...style }}>{children}</div>
    </div>
  );
}

/** The grades in one color, so that they work on any background. */
function Bars({ stats, height, labels }: { stats: Stats; height: number; labels: number }) {
  const tallest = Math.max(...stats.counts);
  return (
    <div style={{ display: "flex", alignItems: "flex-end" }}>
      {gradeShares(stats).map(({ grade, count }) => (
        <div
          key={grade}
          style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, padding: "0 4px" }}
        >
          <div
            style={{
              width: "100%",
              height: Math.max(4, (count / tallest) * height),
              background: "currentColor",
              borderRadius: "8px 8px 0 0",
            }}
          />
          <div style={{ fontSize: labels, marginTop: 10 }}>{grade}</div>
        </div>
      ))}
    </div>
  );
}

interface FactPostProps {
  shape: Shape;
  fact: Fact;
  recap: Recap;
  logos: Logos;
}

export function FactPost({ shape, fact, recap, logos }: FactPostProps) {
  const { label, value, detail, color, course, stats } = fact;
  const portrait = shape === "portrait";
  const text = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: portrait ? 60 : 40, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: portrait ? 270 : 170, fontWeight: 700, lineHeight: 1.05 }}>
        {value}
      </div>
      <div style={{ fontSize: portrait ? 40 : 28 }}>{detail}</div>
    </div>
  );
  const name = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: portrait ? 72 : 48, fontWeight: 700 }}>{course?.code ?? "Every class"}</div>
      <div style={{ display: "block", fontSize: portrait ? 42 : 28, lineHeight: 1.2, marginTop: 4, lineClamp: 2 }}>
        {course?.title ?? "At UT Dallas"}
      </div>
    </div>
  );
  const page = { shape, background: color, logos, corner: `${semesterLabel(recap.semester)} recap` };
  if (portrait) {
    return (
      <Page {...page} style={{ justifyContent: "space-between", paddingTop: 70 }}>
        {text}
        {name}
        <Bars stats={stats} height={250} labels={30} />
      </Page>
    );
  }
  return (
    <Page {...page} style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: 36 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 520 }}>
        {text}
        {name}
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: 520 }}>
        <Bars stats={stats} height={330} labels={22} />
      </div>
    </Page>
  );
}

function Strip() {
  return (
    <div style={{ position: "absolute", left: 0, bottom: 0, display: "flex", width: "100%", height: 28 }}>
      {Object.values(GRADE_COLORS).map((color) => (
        <div key={color} style={{ flex: 1, background: color }} />
      ))}
    </div>
  );
}

/** The first picture on Instagram. */
export function Cover({ recap, logos }: { recap: Recap; logos: Logos }) {
  const { season, year } = recap.semester;
  return (
    <Page shape="portrait" background={DARK} logos={logos} style={{ justifyContent: "center" }}>
      <div style={{ fontSize: 200, fontWeight: 700, lineHeight: 1, letterSpacing: -6 }}>{season}</div>
      <div style={{ fontSize: 200, fontWeight: 700, lineHeight: 1, letterSpacing: -6 }}>{String(year)}</div>
      <div style={{ fontSize: 200, lineHeight: 1, letterSpacing: -6 }}>recap</div>
      <div style={{ fontSize: 46, lineHeight: 1.3, marginTop: 60, color: "#a9a9b0" }}>
        {`How ${formatCount(recap.stats.graded)} grades at UT Dallas turned out`}
      </div>
      <Strip />
    </Page>
  );
}

/** The last picture on Instagram. */
export function Closing({ logos }: { logos: Logos }) {
  return (
    <Page shape="portrait" background={DARK} logos={logos} style={{ justifyContent: "center" }}>
      <div style={{ display: "block", fontSize: 130, fontWeight: 700, lineHeight: 1.05, letterSpacing: -4 }}>
        How did your class do?
      </div>
      <div style={{ display: "block", fontSize: 46, lineHeight: 1.35, marginTop: 50, color: "#a9a9b0" }}>
        {`Look up any class or professor at ${SITE}. It's free, forever.`}
      </div>
      <Strip />
    </Page>
  );
}

/** Every fact in one picture. */
export function Overview({ recap, logos }: { recap: Recap; logos: Logos }) {
  return (
    <Page shape="wide" background={DARK} logos={logos} corner={`${formatCount(recap.stats.graded)} grades`}>
      <div style={{ fontSize: 56, fontWeight: 700, marginTop: 14 }}>{`${semesterLabel(recap.semester)} recap`}</div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", marginTop: 14 }}>
        {recap.facts.map(({ label, value, color, course, detail }) => (
          <div
            key={label}
            style={{
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
              width: 350,
              height: 190,
              marginBottom: 15,
              padding: "18px 22px",
              borderRadius: 20,
              background: color,
              color: textOn(color),
            }}
          >
            <div style={{ fontSize: 22 }}>{label}</div>
            <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1 }}>{value}</div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{course?.code ?? "Every class"}</div>
            <div style={{ fontSize: 18, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {course?.title ?? detail}
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}
