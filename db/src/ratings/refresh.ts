/// <reference lib="dom" />
// ^ for fetch, which this project's version of @types/node is too old to know about.

// Updates raw_data/matched_professor_data.json with everyone's current ratings from Rate My Professors.
// Run with `npm run refreshRatings`, from the root of the repository.
import * as csv from "csv-parse/sync";
import * as fs from "fs/promises";
import * as path from "path";
import {
  buildProfessors,
  countTags,
  findTeachers,
  matchProfiles,
  type Professors,
  type Profile,
  type Review,
} from "./ratings.js";

const DATA_DIR = "../raw_data";
const FILE = path.join(DATA_DIR, "matched_professor_data.json");
const API = "https://www.ratemyprofessors.com/graphql";
const UTD = 1273;

const PROFILES_AT_ONCE = 1000;
/** Per professor. The most anyone at UTD had in 2026 was under 1,000. */
const MOST_REVIEWS = 1000;
/** Requests cover several professors, up to about this many reviews. */
const REVIEWS_AT_ONCE = 400;
const PROFESSORS_AT_ONCE = 10;
/** Kept low to go easy on their site. */
const REQUESTS_AT_ONCE = 3;
const TRIES = 3;
/** If more than this share of the ratings would disappear, something went wrong. */
const MOST_LOST = 0.1;

const encodeId = (type: string, id: string | number) =>
  Buffer.from(`${type}-${id}`).toString("base64");

async function request<T>(query: string, variables = {}): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let problem: string;
    try {
      const response = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(40_000),
      });
      if (response.ok) {
        const { data, errors } = (await response.json()) as { data?: T; errors?: unknown };
        if (data && !errors) return data;
        problem = JSON.stringify(errors);
      } else {
        problem = `status ${response.status}`;
        // They're asking us to stop, so don't try again.
        if (response.status === 403 || response.status === 429) attempt = TRIES;
      }
    } catch (error) {
      problem = String(error);
    }
    if (attempt >= TRIES) throw new Error(`Rate My Professors didn't answer: ${problem}`);
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
}

interface ProfilePage {
  search: {
    teachers: {
      resultCount: number;
      pageInfo: { hasNextPage: boolean; endCursor: string };
      edges: {
        node: {
          legacyId: number;
          firstName: string;
          lastName: string;
          department: string;
          avgRating: number;
          avgDifficulty: number;
          wouldTakeAgainPercent: number;
          numRatings: number;
          courseCodes: { courseName: string }[];
        };
      }[];
    };
  };
}

async function getProfiles(): Promise<Profile[]> {
  const profiles = new Map<string, Profile>();
  let after = "";
  for (;;) {
    const { search } = await request<ProfilePage>(
      `query ($query: TeacherSearchQuery!, $first: Int!, $after: String) {
        search: newSearch {
          teachers(query: $query, first: $first, after: $after) {
            resultCount
            pageInfo { hasNextPage endCursor }
            edges {
              node {
                legacyId firstName lastName department
                avgRating avgDifficulty wouldTakeAgainPercent numRatings
                courseCodes { courseName }
              }
            }
          }
        }
      }`,
      {
        query: { text: "", schoolID: encodeId("School", UTD), fallback: true },
        first: PROFILES_AT_ONCE,
        after,
      }
    );
    const { edges, pageInfo, resultCount } = search.teachers;
    for (const { node } of edges) {
      const id = String(node.legacyId);
      profiles.set(id, {
        id,
        name: `${node.firstName.trim()} ${node.lastName.trim()}`,
        department: node.department,
        quality: node.avgRating,
        difficulty: node.avgDifficulty,
        wouldTakeAgain: node.wouldTakeAgainPercent,
        ratings: node.numRatings,
        courses: node.courseCodes.map((c) => c.courseName.replace(/[-_\s]+/g, "").toUpperCase()),
      });
    }
    if (pageInfo.hasNextPage && edges.length > 0) {
      after = pageInfo.endCursor;
      continue;
    }
    if (profiles.size < resultCount * (1 - MOST_LOST)) {
      throw new Error(`Only got ${profiles.size} of ${resultCount} profiles.`);
    }
    return [...profiles.values()];
  }
}

async function getReviews(profiles: Profile[]): Promise<Map<string, Review[]>> {
  const batches: Profile[][] = [];
  let size = Infinity;
  for (const profile of [...profiles].sort((a, b) => a.ratings - b.ratings)) {
    size += profile.ratings;
    if (size > REVIEWS_AT_ONCE || batches.at(-1)!.length === PROFESSORS_AT_ONCE) {
      batches.push([]);
      size = profile.ratings;
    }
    batches.at(-1)!.push(profile);
  }

  const reviews = new Map<string, Review[]>();
  async function work() {
    for (let batch = batches.pop(); batch; batch = batches.pop()) {
      const data = await request<Record<string, { ratings: { edges: { node: Review }[] } } | null>>(
        `{ ${batch
          .map(
            ({ id }) => `t${id}: node(id: "${encodeId("Teacher", id)}") {
              ... on Teacher { ratings(first: ${MOST_REVIEWS}) { edges { node { date ratingTags } } } }
            }`
          )
          .join("\n")} }`
      );
      for (const { id } of batch) {
        reviews.set(id, data[`t${id}`]?.ratings.edges.map((edge) => edge.node) ?? []);
      }
    }
  }
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, work));
  return reviews;
}

async function readGrades(): Promise<Record<string, string>[]> {
  // Only these have the professors' IDs.
  const files = (await fs.readdir(DATA_DIR)).filter((file) =>
    /^enhanced_grades_.*\.csv$/.test(file)
  );
  const rows = await Promise.all(
    files.map(
      async (file) =>
        csv.parse(await fs.readFile(path.join(DATA_DIR, file)), {
          columns: true,
          bom: true,
        }) as Record<string, string>[]
    )
  );
  return rows.flat();
}

const known = JSON.parse(await fs.readFile(FILE, "utf8")) as Professors;
const teachers = findTeachers(await readGrades(), known);

console.log("Getting profiles from Rate My Professors...");
const profiles = await getProfiles();
const found = matchProfiles(teachers, known, profiles);

const matched = [...new Set(found.matches.values())];
console.log(`Counting tags in ${matched.length} professors' reviews...`);
const tags = countTags(await getReviews(matched));

const professors = buildProfessors(teachers, known, found, tags, new Date());
const everyone = (from: Professors) => Object.values(from).flat();
const rated = (from: Professors) => everyone(from).filter((p) => p.rmp_id);
const [before, after] = [rated(known).length, rated(professors).length];
if (after < before * (1 - MOST_LOST)) {
  throw new Error(
    `Only ${after} professors would have ratings, down from ${before}. Nothing was changed.`
  );
}
const tagged = (from: Professors) => rated(from).filter((p) => p.tags?.length).length;
if (tagged(professors) < tagged(known) * (1 - MOST_LOST)) {
  throw new Error(
    `Only ${tagged(professors)} professors would have tags, down from ${tagged(
      known
    )}. Nothing was changed.`
  );
}
await fs.writeFile(FILE, `${JSON.stringify(professors, null, 2)}\n`);

const hadRating = new Set(rated(known).map((p) => p.instructor_id));
const added = teachers.filter((t) => found.matches.has(t.id) && !hadRating.has(t.id));
console.log(`\nProfessors: ${everyone(known).length} before, ${everyone(professors).length} now`);
console.log(`With ratings: ${before} before, ${after} now`);
console.log(`With tags: ${tagged(known)} before, ${tagged(professors)} now`);

function list(heading: string, lines: string[]) {
  if (lines.length > 0) console.log(`\n${heading}\n${lines.map((line) => `  ${line}`).join("\n")}`);
}
const describe = ({ name, id, ratings }: Profile) => `${name} (rmp_id ${id}, ${ratings} ratings)`;
list(
  "New matches:",
  added.map((t) => `${t.name} (${t.id}): ${describe(found.matches.get(t.id)!)}`)
);
list(
  "No longer on Rate My Professors:",
  found.gone.map((t) => `${t.name} (${t.id})`)
);
list(
  "Might be the same person, so check them. To use one, put its rmp_id on the professor and run this again:",
  found.unsure.map(
    ({ teacher, profile }) => `${teacher.name} (${teacher.id}): ${describe(profile)}`
  )
);
