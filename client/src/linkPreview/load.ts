import { GradesDatabase } from "@utd-grades/db";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import initSqlJs from "sql.js";

/** Reads a file from the repository. vercel.json lists the ones for link previews, so that they're on the server too. */
export const read = (path: string) => readFile(join(process.cwd(), path));

export const readSvg = async (path: string) =>
  `data:image/svg+xml;base64,${(await read(path)).toString("base64")}`;

/** Loads something once, but tries again if it failed. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () =>
    (promise ??= load().catch((error: unknown) => {
      promise = null;
      throw error;
    }));
}

export const getDb = once(async () => {
  const [wasm, data] = await Promise.all([
    read("node_modules/sql.js/dist/sql-wasm.wasm"),
    read("db/utdgrades.sqlite3"),
  ]);
  const SQL = await initSqlJs({ wasmBinary: new Uint8Array(wasm).buffer });
  return new GradesDatabase(new SQL.Database(data));
});

export const getArt = once(async () => {
  const [logo, regular, bold] = await Promise.all([
    readSvg("client/public/ACMDev-logo-white.svg"),
    read("client/public/fonts/Gilroy-Regular.ttf"),
    read("client/public/fonts/Gilroy-Bold.ttf"),
  ]);
  return {
    logo,
    fonts: [
      { name: "Gilroy", data: regular, weight: 400 as const },
      { name: "Gilroy", data: bold, weight: 700 as const },
    ],
  };
});
