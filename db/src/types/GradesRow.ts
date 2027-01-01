/**
 * Corresponds directly to a row in the grades table in the database.
 */
export interface GradesRow {
  id: number;
  semester: number;
  subject: number;
  catalogNumber: number;
  courseName: number | null;
  section: number;
  aPlus: number;
  a: number;
  aMinus: number;
  bPlus: number;
  b: number;
  bMinus: number;
  cPlus: number;
  c: number;
  cMinus: number;
  dPlus: number;
  d: number;
  dMinus: number;
  f: number;
  cr: number;
  nc: number;
  p: number;
  w: number;
  i: number;
  nf: number;
  instructor1: number | null; // FIXME (no professor): why do some sections have no professor???
  instructor2: number | null;
  instructor3: number | null;
  instructor4: number | null;
  instructor5: number | null;
  instructor6: number | null;
  instructor1NetId: string | null;
  /** The id of the class's main listing. Its own id, unless the class is listed under several subjects. */
  classId: number;
  /** The other subjects it's listed under, separated by commas. Every listing has the grades of the whole class. */
  sharedWith: string | null;
}
