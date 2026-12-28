import { GradesDatabase } from "@utd-grades/db";
import { use, useEffect, useState } from "react";
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import dbUrl from "../../../db/utdgrades.sqlite3?url";

async function loadDb(): Promise<GradesDatabase> {
  const [SQL, data] = await Promise.all([
    initSqlJs({ locateFile: () => wasmUrl }),
    fetch(dbUrl).then((response) => {
      if (!response.ok) throw new Error(`Couldn't download the database (${response.status})`);
      return response.arrayBuffer();
    }),
  ]);
  return new GradesDatabase(new SQL.Database(new Uint8Array(data)));
}

// Loaded once, as soon as the app starts, so it's usually ready before the first search is typed.
const dbPromise = loadDb();
dbPromise.catch(() => {
  // useDb() rethrows this to the error screen; without a handler here it's also logged as unhandled.
});

/** The grades database. Suspends until it has loaded. */
export function useDb(): GradesDatabase {
  return use(dbPromise);
}

/** The grades database, or null while it's still loading. For UI that's useful without it. */
export function useDbIfReady(): GradesDatabase | null {
  const [db, setDb] = useState<GradesDatabase | null>(null);
  useEffect(() => {
    dbPromise.then(setDb, () => {});
  }, []);
  return db;
}
