import type { RMPInstructor } from "@utd-grades/db";
import type { Database } from "sql.js";
import type { Grades, Semester } from "../types/Grades";
import { createWhereString, parseSemester, rowToGrades, rowToInstructor, SEASONS } from "./utils";

export interface CourseIndexEntry {
  subject: string;
  catalogNumber: string;
  courseName: string | null;
  sections: number;
  students: number;
}

/** Students per outcome, added up over many sections. */
export type GradeCounts = Pick<
  Grades,
  | "aPlus" | "a" | "aMinus" | "bPlus" | "b" | "bMinus" | "cPlus" | "c" | "cMinus" | "dPlus" | "d" | "dMinus" | "f"
  | "cr" | "nc" | "p" | "w" | "i" | "nf"
  | "totalStudents"
>;

export interface CourseTotals extends GradeCounts {
  subject: string;
  catalogNumber: string;
}

/** One course in one semester. */
export interface SemesterCourse extends CourseTotals {
  professors: number;
}

export interface SemesterTotals extends GradeCounts {
  semester: Semester;
}

const COUNT_COLUMNS = [
  "aPlus", "a", "aMinus", "bPlus", "b", "bMinus", "cPlus", "c", "cMinus", "dPlus", "d", "dMinus", "f",
  "cr", "nc", "p", "w", "i", "nf",
];

export interface ProfessorIndexEntry {
  name: string;
  netId: string | null;
  sections: number;
  students: number;
}

export class GradesDatabase {
  protected db: Database;
  /** Next semester's schedule: the newest semester in the data if none of its sections have recorded students yet, else null. */
  readonly upcomingSemester: Semester | null;

  constructor(db: Database) {
    this.db = db;
    this.upcomingSemester = this.findUpcomingSemester();
  }

  /** Semesters with grades but not a single withdrawal, at any class: the school's data is missing them. */
  getSemestersWithoutWithdrawals(): Semester[] {
    const stmt = this.db.prepare(`
      SELECT semester.string AS semester
      FROM grades
      INNER JOIN strings semester ON semester.id = grades.semesterId
      GROUP BY grades.semesterId
      HAVING SUM(w) = 0 AND SUM(aPlus + a + aMinus + bPlus + b + bMinus + cPlus + c + cMinus + dPlus + d + dMinus + f) > 0
    `);
    const semesters: Semester[] = [];
    while (stmt.step()) {
      const [season, year] = parseSemester(stmt.getAsObject()["semester"] as string);
      semesters.push({ season, year });
    }
    stmt.free();
    return semesters;
  }

  private findUpcomingSemester(): Semester | null {
    const stmt = this.db.prepare(`
      SELECT semester.string AS semester,
             SUM(aPlus + a + aMinus + bPlus + b + bMinus + cPlus + c + cMinus + dPlus + d + dMinus + f
                 + cr + nc + p + w + i + nf) AS students
      FROM grades
      INNER JOIN strings semester ON semester.id = grades.semesterId
      GROUP BY grades.semesterId
    `);

    let newest: { semester: Semester; students: number } | null = null;
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const [season, year] = parseSemester(row["semester"] as string);
      if (
        !newest ||
        year > newest.semester.year ||
        (year === newest.semester.year && SEASONS[season] > SEASONS[newest.semester.season])
      ) {
        newest = { semester: { season, year }, students: row["students"] as number };
      }
    }
    stmt.free();

    return newest && newest.students === 0 ? newest.semester : null;
  }

  close() {
    this.db.close();
  }

  /**
   * Retrieve all sections for a full search query
   * @param search
   */
  getSectionsBySearch(search: string): Grades[] {
    const grades: Grades[] = [];

    const query = `
    SELECT gradesId, * from grades_populated WHERE gradesId IN
      (SELECT id FROM grades_strings WHERE ${createWhereString(search)})
    `;
    const stmt = this.db.prepare(query);
    while (stmt.step()) {
      grades.push(rowToGrades(stmt.getAsObject())!);
    }
    stmt.free();

    // TODO: it would *probably* be better to do this sorting at the db level, but the sorting function isn't super straightforward and I don't know how to benchmark it anyway
    return grades.sort((a, b) => {
      const { season: seasonA, year: yearA } = a.semester;
      const { season: seasonB, year: yearB } = b.semester;

      // sort by semester then catalogNumber then subject then section
      return (
        yearB - yearA ||
        SEASONS[seasonB] - SEASONS[seasonA] ||
        a.catalogNumber.localeCompare(b.catalogNumber) ||
        a.subject.localeCompare(b.subject) ||
        a.section.localeCompare(b.section)
      );
    });
  }

  /** Every section of one course, in no particular order. */
  getSectionsByCourse(subject: string, catalogNumber: string): Grades[] {
    return this.getSections("subject = ? AND catalogNumber = ?", [subject, catalogNumber]);
  }

  /** Every section taught by the professor with this NetID, in no particular order. */
  getSectionsByNetId(netId: string): Grades[] {
    return this.getSections("instructor1NetId = ?", [netId]);
  }

  private getSections(where: string, params: string[]): Grades[] {
    const grades: Grades[] = [];
    const stmt = this.db.prepare(`SELECT * FROM grades_populated WHERE ${where}`);
    stmt.bind(params);
    while (stmt.step()) {
      grades.push(rowToGrades(stmt.getAsObject())!);
    }
    stmt.free();
    return grades;
  }

  /** One entry per distinct course title, for search suggestions. */
  getCourseIndex(): CourseIndexEntry[] {
    const entries: CourseIndexEntry[] = [];
    const stmt = this.db.prepare(`
      SELECT subject.string, catalogNumber.string, courseName.string, COUNT(*), SUM(${COUNT_COLUMNS.join(" + ")})
      FROM grades
      INNER JOIN strings subject ON subject.id = grades.subjectId
      INNER JOIN strings catalogNumber ON catalogNumber.id = grades.catalogNumberId
      LEFT JOIN strings courseName ON courseName.id = grades.courseNameId
      WHERE grades.instructor1Id IS NOT NULL
      GROUP BY grades.subjectId, grades.catalogNumberId, grades.courseNameId
    `);
    while (stmt.step()) {
      const [subject, catalogNumber, courseName, sections, students] = stmt.get();
      entries.push({
        subject: subject as string,
        catalogNumber: catalogNumber as string,
        courseName: courseName as string | null,
        sections: sections as number,
        students: students as number,
      });
    }
    stmt.free();
    return entries;
  }

  /** The courses with the most students over all semesters, biggest first. Optionally only one subject's. */
  getBiggestCourses(limit: number, subject?: string): CourseTotals[] {
    const courses: CourseTotals[] = [];
    const stmt = this.db.prepare(`
      SELECT
        subject.string AS subject,
        catalogNumber.string AS catalogNumber,
        ${COUNT_COLUMNS.map((column) => `SUM(${column}) AS ${column}`).join(", ")},
        SUM(${COUNT_COLUMNS.join(" + ")}) AS totalStudents
      FROM grades
      INNER JOIN strings subject ON subject.id = grades.subjectId
      INNER JOIN strings catalogNumber ON catalogNumber.id = grades.catalogNumberId
      WHERE grades.instructor1Id IS NOT NULL AND (?1 IS NULL OR subject.string = ?1)
      GROUP BY grades.subjectId, grades.catalogNumberId
      ORDER BY totalStudents DESC
      LIMIT ?2
    `);
    stmt.bind([subject ?? null, limit]);
    while (stmt.step()) {
      courses.push(stmt.getAsObject() as unknown as CourseTotals);
    }
    stmt.free();
    return courses;
  }

  /** Everything students got in each semester that has letter grades, in no particular order. */
  getSemesterTotals(): SemesterTotals[] {
    const totals: SemesterTotals[] = [];
    const stmt = this.db.prepare(`
      SELECT
        semester.string AS semester,
        ${COUNT_COLUMNS.map((column) => `SUM(${column}) AS ${column}`).join(", ")},
        SUM(${COUNT_COLUMNS.join(" + ")}) AS totalStudents
      FROM grades
      INNER JOIN strings semester ON semester.id = grades.semesterId
      WHERE grades.instructor1Id IS NOT NULL
        AND grades.classId = grades.id -- a class listed under several subjects is still one class
      GROUP BY grades.semesterId
      HAVING SUM(aPlus + a + aMinus + bPlus + b + bMinus + cPlus + c + cMinus + dPlus + d + dMinus + f) > 0
    `);
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const [season, year] = parseSemester(row["semester"] as string);
      totals.push({ ...(row as unknown as GradeCounts), semester: { season, year } });
    }
    stmt.free();
    return totals;
  }

  /** Every course with students in one semester, in no particular order. */
  getSemesterCourses({ season, year }: Semester): SemesterCourse[] {
    const courses: SemesterCourse[] = [];
    const stmt = this.db.prepare(`
      SELECT
        subject.string AS subject,
        catalogNumber.string AS catalogNumber,
        COUNT(DISTINCT COALESCE(grades.instructor1NetId, grades.instructor1Id)) AS professors,
        ${COUNT_COLUMNS.map((column) => `SUM(${column}) AS ${column}`).join(", ")},
        SUM(${COUNT_COLUMNS.join(" + ")}) AS totalStudents
      FROM grades
      INNER JOIN strings semester ON semester.id = grades.semesterId
      INNER JOIN strings subject ON subject.id = grades.subjectId
      INNER JOIN strings catalogNumber ON catalogNumber.id = grades.catalogNumberId
      WHERE grades.instructor1Id IS NOT NULL AND semester.string = ?
      GROUP BY grades.subjectId, grades.catalogNumberId
      HAVING totalStudents > 0
    `);
    stmt.bind([`${season} ${year}`]);
    while (stmt.step()) {
      courses.push(stmt.getAsObject() as unknown as SemesterCourse);
    }
    stmt.free();
    return courses;
  }

  /** One entry per distinct professor name and NetID, for search suggestions. */
  getProfessorIndex(): ProfessorIndexEntry[] {
    const entries: ProfessorIndexEntry[] = [];
    const stmt = this.db.prepare(`
      SELECT instructor1.string, grades.instructor1NetId, COUNT(*), SUM(${COUNT_COLUMNS.join(" + ")})
      FROM grades
      INNER JOIN strings instructor1 ON instructor1.id = grades.instructor1Id
      WHERE grades.classId = grades.id -- a class listed under several subjects is still one class
      GROUP BY grades.instructor1Id, grades.instructor1NetId
    `);
    while (stmt.step()) {
      const [name, netId, sections, students] = stmt.get();
      entries.push({
        name: name as string,
        netId: netId as string | null,
        sections: sections as number,
        students: students as number,
      });
    }
    stmt.free();
    return entries;
  }

  getSectionById(id: number): Grades | null {
    const stmt = this.db.prepare("SELECT * FROM grades_populated WHERE gradesId = ? LIMIT 1");
    const grades = rowToGrades(stmt.getAsObject([id]));

    stmt.free();

    return grades;
  }

  getInstructorsByName(name: string): RMPInstructor[] {
    const instructors: RMPInstructor[] = [];
    const stmt = this.db.prepare(`SELECT * FROM instructors WHERE name LIKE ?`);
    stmt.bind([name]); // Bind the value properly with wildcards

    while (stmt.step()) {
      const instructor = rowToInstructor(stmt.getAsObject());
      if (instructor) {
        instructors.push(instructor);
      }
    }

    stmt.free();

    return instructors;
  }

  getInstructorByNetId(netId: string): RMPInstructor | null {
    const stmt = this.db.prepare(`SELECT * FROM instructors WHERE instructor_id = ? LIMIT 1`);
    stmt.bind([netId]);

    const instructor = stmt.step() ? rowToInstructor(stmt.getAsObject()) : null;

    stmt.free();
    return instructor;
  }

  getCourseRating(instructor_id: string, course_code: string): number | null {
    const stmt = this.db.prepare(
      `SELECT * FROM course_ratings WHERE instructor_id LIKE ? AND course_code LIKE ?`
    );
    stmt.bind([instructor_id, course_code]);

    const result = stmt.step() ? (stmt.getAsObject()["rating"] as number) : null;

    stmt.free();
    return result;
  }

  /**
   * Provide options for autocomplete (partial) queries
   * @param partialQuery
   */
  getSectionStrings(partialQuery: string): string[] {
    if (partialQuery === "") return [];

    const strings: string[] = [];

    const stmt = this.db.prepare(
      `SELECT string FROM autocomplete_strings WHERE ${createWhereString(
        partialQuery
      )} ORDER BY priority`
    );

    while (stmt.step()) {
      strings.push(stmt.get()[0] as string);
    }

    return strings;
  }
}
