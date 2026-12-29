import { ImageResponse } from "@vercel/og";
import { parseResultsQuery, parseSearchString, stringifySearch } from "../lib/resultsQuery";
import { Card } from "./Card";
import { describeLink, IMAGE_SIZE, replacePreviewTags, type Picture } from "./describe";
import { getArt, getDb, once, read } from "./load";

const getPage = once(() => read("client/out/index.html").then(String));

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
