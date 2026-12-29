import type { Grades, GradesDatabase } from "@utd-grades/db";
import { aggregate } from "./stats";

export const CORE_CATALOG = {
  year: 2026,
  url: "https://catalog.utdallas.edu/2026/undergraduate/curriculum/core-curriculum",
};

export interface CoreArea {
  /** The number UT Dallas gives it. */
  id: string;
  name: string;
  /** Credit hours every student needs from it. */
  hours: number;
  courses: string[];
}

/**
 * The classes that count toward each part of the core curriculum. The grade data doesn't say, so they're copied from
 * the catalog (see CORE_CATALOG), which has a new list every year.
 */
export const CORE_AREAS: CoreArea[] = [
  {
    id: "010",
    name: "Communication",
    hours: 6,
    // prettier-ignore
    courses: [
      "ATCM 2340", "COMM 1311", "COMM 1315", "COMM 2320", "ECS 2390", "EPPS 2307", "GEOS 2307",
      "GISC 2307", "RHET 1301", "RHET 1302", "RHET 2302", "SPAU 2301",
    ],
  },
  {
    id: "020",
    name: "Mathematics",
    hours: 3,
    // prettier-ignore
    courses: [
      "MATH 1306", "MATH 1314", "MATH 1316", "MATH 1325", "MATH 2306", "MATH 2312", "MATH 2413",
      "MATH 2414", "MATH 2415", "MATH 2417", "PHIL 2303", "PSY 2317", "STAT 1342",
    ],
  },
  {
    id: "030",
    name: "Life and Physical Sciences",
    hours: 6,
    // prettier-ignore
    courses: [
      "BIOL 1318", "BIOL 2311", "BIOL 2312", "CGS 2301", "CHEM 1311", "CHEM 1312", "CHEM 1315",
      "CHEM 1316", "ENVR 2302", "GEOG 2302", "GEOS 1303", "GEOS 1304", "GEOS 2302", "GEOS 2310",
      "GEOS 2321", "GEOS 2340", "ISNS 2359", "ISNS 2367", "ISNS 2368", "NATS 1311", "NATS 2333",
      "PHYS 1101", "PHYS 1301", "PHYS 1302", "PHYS 2125", "PHYS 2325", "PHYS 2326", "PSY 2364",
    ],
  },
  {
    id: "040",
    name: "Language, Philosophy and Culture",
    hours: 3,
    // prettier-ignore
    courses: [
      "AMS 2300", "AMS 2341", "ATCM 2300", "ATCM 2322", "ATCM 2325", "COMM 1320", "COMM 2314",
      "FILM 1303", "HIST 2340", "HIST 2341", "HIST 2350", "HIST 2360", "HIST 2370", "HUMA 1301",
      "LIT 1301", "LIT 2322", "LIT 2329", "LIT 2331", "PHIL 1301", "PHIL 1305", "PHIL 1306", "PHIL 2316",
      "PHIL 2317", "RELS 1325",
    ],
  },
  {
    id: "050",
    name: "Creative Arts",
    hours: 3,
    // prettier-ignore
    courses: [
      "AHST 1303", "AHST 1304", "AHST 2331", "ARTS 1301", "ATCM 2321", "CRWT 2301", "DANC 1305",
      "DANC 1310", "FILM 2332", "LIT 1311", "LIT 1315", "MUSI 1306", "MUSI 2321", "MUSI 2322",
      "PHIL 1307", "THEA 1310",
    ],
  },
  {
    id: "060",
    name: "American History",
    hours: 6,
    // prettier-ignore
    courses: [
      "HIST 1301", "HIST 1302", "HIST 2301", "HIST 2330", "HIST 2381", "HIST 2384",
    ],
  },
  {
    id: "070",
    name: "Government/Political Science",
    hours: 6,
    // prettier-ignore
    courses: [
      "GOVT 2107", "GOVT 2305", "GOVT 2306",
    ],
  },
  {
    id: "080",
    name: "Social and Behavioral Sciences",
    hours: 3,
    // prettier-ignore
    courses: [
      "BA 1310", "BA 1320", "CLDP 2314", "CRIM 1301", "CRIM 1307", "ECON 2301", "ECON 2302", "GEOG 2303",
      "GST 2300", "LIT 1331", "PA 2325", "PSY 2301", "PSY 2314", "SOC 1301", "SOC 1306", "SOC 2300",
    ],
  },
  {
    id: "090",
    name: "Component Area Option",
    hours: 6,
    // prettier-ignore
    courses: [
      "ARAB 1311", "ARAB 1312", "ARAB 2311", "ARHM 2340", "CHEM 1111", "CHEM 1115", "CHIN 2311",
      "CHIN 2312", "EPPS 2301", "EPPS 2302", "JAPN 1311", "JAPN 1312", "JAPN 2311", "JAPN 2312",
      "KORE 2311", "KORE 2312", "MATH 1326", "MATH 2419", "SPAN 1311", "SPAN 1312", "SPAN 2311",
      "SPAN 2312",
    ],
  },
];

/** Whether the search is for core classes in general, rather than something with "core" in its name. */
export function isCoreSearch(search: string): boolean {
  return /^core( (class(es)?|courses?|curriculum))?$/i.test(search.trim().replace(/\s+/g, " "));
}

/** The area with this id, or the first one. */
export function findCoreArea(id: string | undefined): CoreArea {
  return CORE_AREAS.find((area) => area.id === id) ?? CORE_AREAS[0]!;
}

/** An area's courses, the ones with the most students first. Leaves out courses there's no data for. */
export function getCoreCourses(db: GradesDatabase, area: CoreArea): { code: string; sections: Grades[] }[] {
  return area.courses
    .map((code) => {
      const [subject, catalogNumber] = code.split(" ") as [string, string];
      const sections = db.getSectionsByCourse(subject, catalogNumber);
      return { code, sections, students: aggregate(sections).students };
    })
    .filter(({ sections }) => sections.length > 0)
    .sort((a, b) => b.students - a.students)
    .map(({ code, sections }) => ({ code, sections }));
}
