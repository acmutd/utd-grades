import {
  buildProfessors,
  countTags,
  findTeachers,
  matchProfiles,
  normalizeName,
  type Professors,
  type Profile,
  type Review,
} from "../ratings";

const row = (name: string, id: string, course: string, grades: Record<string, string>) => {
  const [subject, number] = course.split(" ");
  return {
    "Subject": subject!,
    "Catalog Nbr": number!,
    "Instructor 1": name,
    "instructor_id": id,
    ...grades,
  };
};
const profile = (id: string, name: string, courses: string[], ratings = 5): Profile => ({
  id,
  name,
  department: "Computer Science",
  quality: 4,
  difficulty: 3,
  wouldTakeAgain: 83.6,
  ratings,
  courses,
});
const person = (instructor_id: string, rmp_id?: string | null) => ({
  ...(rmp_id !== undefined && { rmp_id }),
  instructor_id,
  overall_grade_rating: 4,
  total_grade_count: 10,
  course_ratings: { CS1337: 4 },
});
const matchedIds = (found: ReturnType<typeof matchProfiles>) =>
  Object.fromEntries([...found.matches].map(([id, { id: rmpId }]) => [id, rmpId]));

test("names are written the way the site looks them up", () => {
  expect(normalizeName("Smith, John A")).toBe("john smith");
  expect(normalizeName("O'Brien-Lee, Mary Ann")).toBe("mary ann obrien lee");
  expect(normalizeName("John  Smith ")).toBe("john smith");
});

describe("findTeachers", () => {
  test("adds up everyone's grades", () => {
    const teachers = findTeachers(
      [
        row("Smith, John A", "jas1", "CS 1337", { A: "3", F: "1" }),
        row("Smith, John", "jas1", "CS 2336", { "A+": "4", "B": "" }),
        row("Smith, John", "jas1", "CS 9999", {}),
        row("Nobody, Known", "", "CS 1337", { A: "3" }),
        row("Nobody, Known", "none", "CS 1337", { A: "3" }),
      ],
      {}
    );
    expect(teachers).toEqual([
      {
        id: "jas1",
        name: "john smith",
        courses: new Set(["CS1337", "CS2336"]),
        grades: {
          overall_grade_rating: 4.38, // 28 points / 8 grades = 3.5 of 4
          total_grade_count: 8,
          course_ratings: { CS1337: 3.75, CS2336: 5 },
        },
      },
    ]);
  });

  test("includes new professors, with what they're about to teach", () => {
    const rows = [row("Doe, Jo", "abc", "CS 1337", {}), row("Doe, Jo", "abc", "CS 2336", {})];
    const teachers = findTeachers(rows, {});
    expect(teachers).toEqual([
      {
        id: "abc",
        name: "jo doe",
        courses: new Set(["CS1337", "CS2336"]),
        grades: { overall_grade_rating: null, total_grade_count: 0, course_ratings: {} },
      },
    ]);
    const found = matchProfiles(teachers, {}, [
      profile("1", "Jo Doe", ["ART1301"], 9),
      profile("2", "Jo Doe", ["CS2336"]),
    ]);
    expect(matchedIds(found)).toEqual({ abc: "2" });
    const file = buildProfessors(teachers, {}, found, new Map(), new Date(0));
    expect(findTeachers(rows, file)).toEqual(teachers);
  });

  test("ignores sections with someone else's ID, but not a new name", () => {
    const a = { A: "1" };
    const [wrong] = findTeachers(
      [
        row("Lee, Kim", "abc", "CS 1", a),
        row("Doe, Jo", "abc", "CS 2", a),
        row("Doe, Jo", "abc", "CS 3", a),
      ],
      {}
    );
    expect([wrong!.name, Object.keys(wrong!.grades.course_ratings)]).toEqual([
      "jo doe",
      ["CS2", "CS3"],
    ]);

    const [renamed] = findTeachers([row("Doe, Jo", "abc", "CS 2", a)], {
      "jo park": [person("abc")],
    });
    expect([renamed!.name, Object.keys(renamed!.grades.course_ratings)]).toEqual([
      "jo park",
      ["CS2"],
    ]);
  });
});

describe("matchProfiles", () => {
  const match = (known: Professors, profiles: Profile[]) =>
    matchProfiles(findTeachers([], known), known, profiles);

  test("needs the same name and a course in common", () => {
    const known = {
      "jeff manzi": [person("a")],
      "ann lee": [person("b")],
      "bo diaz": [person("c")],
    };
    const found = match(known, [
      profile("1", "Jeffrey Manzi", ["CS1337"]),
      profile("2", "Sue Lee", ["CS1337"]),
      profile("3", "Robert Diaz", ["ART1301"]),
    ]);
    expect(matchedIds(found)).toEqual({ a: "1" });
    expect(found.unsure.map((u) => [u.teacher.id, u.profile.id])).toEqual([["b", "2"]]);
  });

  test("the same name is enough if nobody else has it", () => {
    const one = { "ann lee": [person("a")] };
    expect(matchedIds(match(one, [profile("1", "Ann Lee", [])]))).toEqual({ a: "1" });
    const two = { "ann lee": [person("a"), person("b")] };
    expect(matchedIds(match(two, [profile("1", "Ann Lee", [])]))).toEqual({});
  });

  test("uses the profile with the most ratings, and never one without any", () => {
    const known = { "ann lee": [person("a")], "bo diaz": [person("b")] };
    const found = match(known, [
      profile("1", "Ann Lee", ["CS1337"], 2),
      profile("2", "Ann Lee", ["CS1337"], 20),
      profile("3", "Bo Diaz", ["CS1337"], 0),
    ]);
    expect(matchedIds(found)).toEqual({ a: "2" });
  });

  test("corrections in the file stay", () => {
    const known = { "vincent ng": [person("a", "1")], "ann lee": [person("b", null)] };
    const found = match(known, [
      profile("1", "Yu Chung", []),
      profile("2", "Vincent Ng", ["CS1337"]),
      profile("3", "Ann Lee", ["CS1337"]),
    ]);
    expect(matchedIds(found)).toEqual({ a: "1" });
    expect(found.unsure).toEqual([]);
  });

  test("says whose profile is gone", () => {
    const found = match({ "ann lee": [person("a", "1")] }, []);
    expect(found.gone.map((t) => t.id)).toEqual(["a"]);
  });
});

test("countTags finds what's said most, however it's written", () => {
  const review = (date: string, ratingTags: string | null): Review => ({ date, ratingTags });
  const tags = countTags(
    new Map([
      [
        "1",
        [
          review("2024", "LOTS OF HOMEWORK--Caring"),
          review("2025", "Lots of homework--Respected"),
          review("2026", "Lots of homework"),
          review("2026", null),
          review("2020", "A--B--C"),
        ],
      ],
      ["2", []],
    ])
  );
  expect(tags.get("1")).toEqual(["Lots of homework", "Respected", "Caring", "A", "B"]);
  expect(tags.get("2")).toEqual([]);
});

test("buildProfessors keeps everyone, and running it again changes nothing", () => {
  const known: Professors = {
    "ann lee": [person("a", "1"), person("b", null)],
    "bo diaz": [person("c", "9")],
  };
  const run = (from: Professors) => {
    const teachers = findTeachers([row("New, Person", "d", "CS 1337", { A: "1" })], from);
    const found = matchProfiles(teachers, from, [profile("1", "Ann Lee", ["CS1337"])]);
    return buildProfessors(teachers, from, found, new Map([["1", ["Caring"]]]), new Date(0));
  };
  const result = run(known);
  expect(Object.keys(result)).toEqual(["ann lee", "bo diaz", "person new"]);
  expect(result["ann lee"]![0]).toMatchObject({
    rmp_id: "1",
    would_take_again: 84,
    tags: ["Caring"],
  });
  expect(result["ann lee"]![1]).toEqual(person("b", null));
  expect(result["bo diaz"]).toEqual([person("c")]);
  expect(run(result)).toEqual(result);
});
