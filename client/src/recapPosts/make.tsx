import { ImageResponse } from "@vercel/og";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import { getRecap } from "../lib/recap";
import { semesterLabel } from "../lib/stats";
import { getArt, getDb, readSvg } from "../linkPreview/load";
import { Closing, Cover, FactPost, Overview, SIZES, type Shape } from "./Post";

const fileName = (text: string) => text.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-");

/** Makes pictures of the latest semester's recap to post on Instagram and LinkedIn. Returns where they are. */
export async function makeRecapPosts(folder: string): Promise<string[]> {
  const recap = getRecap(await getDb());
  if (!recap) throw new Error("There's no semester to recap");
  const { logo, fonts } = await getArt();
  const logos = { white: logo, black: await readSvg("client/public/ACMDev-logo.svg") };
  const facts = (shape: Shape) =>
    recap.facts.map((fact) => ({
      name: fileName(fact.label),
      post: <FactPost shape={shape} fact={fact} recap={recap} logos={logos} />,
    }));

  const sets: { site: string; shape: Shape; posts: { name: string; post: ReactElement }[] }[] = [
    {
      site: "instagram",
      shape: "portrait",
      posts: [
        { name: "cover", post: <Cover recap={recap} logos={logos} /> },
        ...facts("portrait"),
        { name: "closing", post: <Closing logos={logos} /> },
      ],
    },
    {
      site: "linkedin",
      shape: "wide",
      posts: [{ name: "overview", post: <Overview recap={recap} logos={logos} /> }, ...facts("wide")],
    },
  ];

  const made: string[] = [];
  for (const { site, shape, posts } of sets) {
    const path = join(folder, fileName(semesterLabel(recap.semester)), site);
    await mkdir(path, { recursive: true });
    for (const [i, { name, post }] of posts.entries()) {
      const file = join(path, `${i + 1}-${name}.png`);
      const image = new ImageResponse(post, { ...SIZES[shape], fonts });
      await writeFile(file, Buffer.from(await image.arrayBuffer()));
      made.push(file);
    }
  }
  return made;
}
