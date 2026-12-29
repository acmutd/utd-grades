import * as fs from "fs/promises";
import initSqlJs from "sql.js/dist/sql-wasm";
import { GradesDatabase } from "../GradesDatabase";

let db: GradesDatabase;

async function initCon() {
  if (!db) {
    const SQL = await initSqlJs();
    db = new GradesDatabase(
      new SQL.Database(new Uint8Array(await fs.readFile("utdgrades.sqlite3")))
    );
  }
}

beforeAll(async () => {
  await initCon();
});

describe("Upcoming semester", () => {
  test("Should detect the newest semester with no recorded students as upcoming", () => {
    // raw_data's newest file is Spring 2027's schedule, which has no grades yet.
    expect(db.upcomingSemester).toEqual({ season: "Spring", year: 2027 });
  });
});

describe("Test sample queries", () => {
  test("Should search by course prefix and number", () => {
    const queries = [
      {
        search: "CS 1337",
        expected: { coursePrefix: "CS", courseNumber: "1337" },
      },
      {
        search: "BCOM 3310",
        expected: { coursePrefix: "BCOM", courseNumber: "3310" },
      },
      {
        search: "HIST 1301",
        expected: { coursePrefix: "HIST", courseNumber: "1301" },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
    }
  });

  test("Should handle lowercase course prefixes", () => {
    const queries = [
      {
        search: "cs 1337",
        expected: { coursePrefix: "CS", courseNumber: "1337" },
      },
      {
        search: "bcom 3310",
        expected: { coursePrefix: "BCOM", courseNumber: "3310" },
      },
      {
        search: "hist 1301",
        expected: { coursePrefix: "HIST", courseNumber: "1301" },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
    }
  });

  test("Should handle section numbers", () => {
    const queries = [
      {
        search: "CS 1337.001",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          sectionNumber: "1",
        },
      },
      {
        search: "CS 1337.0U1",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          sectionNumber: "0U1",
        },
      },
      {
        search: "BCOM 3310.HON",
        expected: {
          coursePrefix: "BCOM",
          courseNumber: "3310",
          sectionNumber: "HON",
        },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
      expect(response.section.includes(expected.sectionNumber)).toBeTruthy();
    }
  });

  test("Should handle semesters", () => {
    const queries = [
      {
        search: "CS 1337 fall 2019",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          semester: {
            season: "Fall",
            year: 2019,
          },
        },
      },
      {
        search: "BCOM 3310 Summer 2019",
        expected: {
          coursePrefix: "BCOM",
          courseNumber: "3310",
          semester: {
            season: "Summer",
            year: 2019,
          },
        },
      },
      {
        search: "HIST 1301 Spring 2018",
        expected: {
          coursePrefix: "HIST",
          courseNumber: "1301",
          semester: {
            season: "Spring",
            year: 2018,
          },
        },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
      expect(response.semester).toEqual(expected.semester);
    }
  });

  test("Should handle professor names", () => {
    const queries = [
      {
        search: "CS 1337 Jason Smith",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          professorFirstName: "Jason W",
          professorLastName: "Smith",
        },
      },
      {
        search: "CS 1337 jason smith",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          professorFirstName: "Jason W",
          professorLastName: "Smith",
        },
      },
      {
        search: "CS 1337 Cole",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          professorFirstName: "John",
          professorLastName: "Cole",
        },
      },
      {
        search: "CS 1337 cole",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          professorFirstName: "John",
          professorLastName: "Cole",
        },
      },
    ];

    for (const { search, expected } of queries) {
      // Upcoming-semester sections (no grades yet) sort first and can spell names differently
      // (e.g. "Jason Smith" vs "Jason W Smith"), so check the first graded section.
      const response = db.getSectionsBySearch(search).find((s) => s.totalStudents > 0);
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
      expect(response.instructor1?.first).toEqual(expected.professorFirstName);
      expect(response.instructor1?.last).toEqual(expected.professorLastName);
    }
  });

  test("Should handle professor-only", () => {
    const queries = [
      {
        search: "Stephen Perkins",
        expected: {
          professorFirstName: "Stephen J",
          professorLastName: "Perkins",
        },
      },
      {
        search: "Kristen Lawson",
        expected: {
          professorFirstName: "Kristen A",
          professorLastName: "Lawson",
        },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.instructor1?.first).toEqual(expected.professorFirstName);
      expect(response.instructor1?.last).toEqual(expected.professorLastName);
    }
  });

  test("Should handle everything together", () => {
    const queries = [
      {
        search: "CS 1337.502 fall 2019 Stephen Perkins",
        expected: {
          coursePrefix: "CS",
          courseNumber: "1337",
          sectionNumber: "501",
          semester: {
            season: "Fall",
            year: 2019,
          },
          professorFirstName: "Stephen J",
          professorLastName: "Perkins",
        },
      },
      {
        search: "BCOM 3310.HON Fall 2019 Kristen Lawson",
        expected: {
          coursePrefix: "BCOM",
          courseNumber: "3310",
          sectionNumber: "HON",
          semester: {
            season: "Fall",
            year: 2019,
          },
          professorFirstName: "Kristen A",
          professorLastName: "Lawson",
        },
      },
    ];

    for (const { search, expected } of queries) {
      const response = db.getSectionsBySearch(search)[0];
      if (!response) throw new Error("response was empty");

      expect(response.catalogNumber).toEqual(expected.courseNumber);
      expect(response.subject).toEqual(expected.coursePrefix);
      expect(response.semester).toEqual(expected.semester);
      expect(response.instructor1?.first).toEqual(expected.professorFirstName);
      expect(response.instructor1?.last).toEqual(expected.professorLastName);
    }
  });
});

afterAll(() => {
  db.close();
});

describe("Search edge cases", () => {
  test("Should handle apostrophes in names", () => {
    const response = db.getSectionsBySearch("O'Brien");
    expect(response.length).toBeGreaterThan(0);
    expect(response.every((s) => s.instructor1!.last === "O'Brien")).toBe(true);
    expect(db.getSectionStrings("O'Toole").length).toBeGreaterThan(0);
  });

  test("Should find variable-credit courses", () => {
    const response = db.getSectionsBySearch("MUSI 4V12");
    expect(response.length).toBeGreaterThan(0);
    expect(response.every((s) => s.subject === "MUSI" && s.catalogNumber === "4V12")).toBe(true);
  });
});

describe("Direct lookups", () => {
  test("Should return exactly one course's sections", () => {
    const response = db.getSectionsByCourse("CS", "3345");
    expect(response.length).toBe(db.getSectionsBySearch("CS 3345").length);
    expect(response.every((s) => s.subject === "CS" && s.catalogNumber === "3345")).toBe(true);
  });

  test("Should return a professor's sections by NetID", () => {
    const netId = db.getSectionsByCourse("CS", "3345").find((s) => s.instructor1NetId)!.instructor1NetId!;
    const response = db.getSectionsByNetId(netId);
    expect(response.length).toBeGreaterThan(0);
    expect(response.every((s) => s.instructor1NetId === netId)).toBe(true);
  });

  test("Should index every course and professor", () => {
    const courses = db.getCourseIndex();
    const professors = db.getProfessorIndex();
    expect(courses.some((c) => c.subject === "CS" && c.catalogNumber === "3345")).toBe(true);
    expect(professors.some((p) => p.name.endsWith("O'Brien"))).toBe(true);

    const total = (entries: { sections: number }[]) => entries.reduce((sum, e) => sum + e.sections, 0);
    // Courses count every listing of a class, professors count the class once.
    expect(total(professors)).toBeGreaterThan(0.9 * total(courses));
    expect(total(professors)).toBeLessThan(total(courses));
  });
});

describe("Classes listed under several subjects", () => {
  const find = (subject: string, catalogNumber: string, section: string, semester: string) =>
    db
      .getSectionsByCourse(subject, catalogNumber)
      .find((s) => s.section === section && `${s.semester.season} ${s.semester.year}` === semester)!;

  test("Should give every listing the grades of the whole class", () => {
    // 54 students are listed under CS and 10 under SE.
    const cs = find("CS", "3345", "004", "Spring 2024");
    const se = find("SE", "3345", "004", "Spring 2024");
    expect(cs.totalStudents).toBe(64);
    expect(se.totalStudents).toBe(64);
    expect(se.stats).toEqual(cs.stats);
    expect(cs.sharedWith).toEqual(["SE"]);
    expect(se.sharedWith).toEqual(["CS"]);
  });

  test("Should have one main listing, in the bigger course", () => {
    const cs = find("CS", "3345", "004", "Spring 2024");
    expect(cs.classId).toBe(cs.id);
    expect(find("SE", "3345", "004", "Spring 2024").classId).toBe(cs.id);
  });

  test("Should leave other classes alone", () => {
    for (const section of db.getSectionsByCourse("CS", "1337").filter((s) => s.sharedWith.length === 0)) {
      expect(section.classId).toBe(section.id);
    }
    // Same number, section, semester and professor, but they aren't the same class.
    expect(db.getSectionsByCourse("SOC", "1301").every((s) => !s.sharedWith.includes("CRIM"))).toBe(true);
  });
});
