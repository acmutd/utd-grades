import { GradesDatabase } from "@utd-grades/db";
import { ImageResponse } from "@vercel/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import initSqlJs from "sql.js";
import { parseResultsQuery, parseSearchString, stringifySearch } from "../lib/resultsQuery";
import { Card } from "./Card";
import { describeLink, IMAGE_SIZE, replacePreviewTags, type Picture } from "./describe";

/** Files from the repository. vercel.json lists them, so that they're there on the server too. */
const read = (path: string) => readFile(join(process.cwd(), path));

/** Loads something once, but tries again if it failed. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () =>
    (promise ??= load().catch((error: unknown) => {
      promise = null;
      throw error;
    }));
}

const getDb = once(async () => {
  const [wasm, data] = await Promise.all([
    read("node_modules/sql.js/dist/sql-wasm.wasm"),
    read("db/utdgrades.sqlite3"),
  ]);
  const SQL = await initSqlJs({ wasmBinary: new Uint8Array(wasm).buffer });
  return new GradesDatabase(new SQL.Database(data));
});

const getPage = once(() => read("client/out/index.html").then(String));

const getArt = once(async () => {
  const [logo, regular, bold] = await Promise.all([
    read("client/public/ACMDev-logo-white.svg"),
    read("client/public/fonts/Gilroy-Regular.ttf"),
    read("client/public/fonts/Gilroy-Bold.ttf"),
  ]);
  return {
    logo: `data:image/svg+xml;base64,${logo.toString("base64")}`,
    fonts: [
      { name: "Gilroy", data: regular, weight: 400 as const },
      { name: "Gilroy", data: bold, weight: 700 as const },
    ],
  };
});

/** The parts of a results page's address that decide its preview. */
function getQuery(url: URL) {
  const { search, who, area } = parseResultsQuery(parseSearchString(url.search));
  return { search, ...(who && { who }), ...(area && { area }) };
}

/** The results page as chat apps get it: the usual page, but with tags about what the link is for. */
export async function servePage(request: Request): Promise<Response> {
  const url = new URL(request.url);
  let html = await getPage();
  try {
    const query = getQuery(url);
    const preview = describeLink(await getDb(), query);
    if (preview) {
      const imageQuery = preview.picture.kind === "site" ? "" : stringifySearch(query);
      html = replacePreviewTags(html, preview, `${url.origin}/api/og${imageQuery}`);
    }
  } catch (error) {
    // The page works without it.
    console.error("Couldn't describe the link", error);
  }
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Everyone else gets a different page at the same address.
      "Cache-Control": "private, no-store",
    },
  });
}

/** The picture for a link preview. Without a search, it's the one for the whole site. */
export async function serveImage(request: Request): Promise<Response> {
  const query = getQuery(new URL(request.url));
  const preview = query.search ? describeLink(await getDb(), query) : null;
  const picture: Picture = preview?.picture ?? { kind: "site" };
  const { logo, fonts } = await getArt();
  return new ImageResponse(<Card picture={picture} logo={logo} />, {
    ...IMAGE_SIZE,
    fonts,
    // Vercel keeps it until the next deploy, which is also when the grades can change.
    // In lowercase, or it would be added to the default instead of replacing it.
    headers: { "cache-control": "public, max-age=86400, s-maxage=31536000" },
  });
}
