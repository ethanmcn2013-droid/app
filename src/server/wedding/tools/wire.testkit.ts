import { createClient } from "@libsql/client/http";
import { drizzle } from "drizzle-orm/libsql/http";
import * as schema from "../../db/schema";
import type { ToolsDatabase } from "./stored";

/**
 * For tests only: the database as it is in production, across a network.
 *
 * The same file as before, with the real network client in front of it and a
 * stand-in for its server behind. It counts the trips, and `slow` makes each
 * of them take a while. Only the parts of the protocol the client uses are here
 * (Hrana over HTTP, version 2).
 */

/** Node's own SQLite, as much of it as is used here. Its types come with a later @types/node than the app has. */
type In = null | number | bigint | string;
type Sqlite = {
  readonly isTransaction: boolean;
  prepare(sql: string): { setReturnArrays(on: boolean): void; columns(): { name: string; type: string | null }[]; all(...args: In[]): unknown[][]; run(...args: In[]): unknown; get(): unknown };
  close(): void;
};
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as unknown as { DatabaseSync: new (file: string, options: object) => Sqlite };

type Value = { type: "null" } | { type: "integer"; value: string } | { type: "float"; value: number } | { type: "text"; value: string };
type Stmt = { sql?: string; sql_id?: number; args?: Value[]; want_rows?: boolean };
type Cond = { type: "ok" | "error"; step: number } | { type: "not"; cond: Cond } | { type: "and" | "or"; conds: Cond[] } | { type: "is_autocommit" };
type Ask = { type: string; stmt?: Stmt; batch?: { steps: { condition?: Cond; stmt: Stmt }[] }; sql?: string; sql_id?: number };

const into = (v: Value): In => (v.type === "null" ? null : v.type === "integer" ? BigInt(v.value) : v.value);
const outOf = (v: unknown): Value => (v === null ? { type: "null" } : typeof v === "number" || typeof v === "bigint" ? (Number.isInteger(Number(v)) ? { type: "integer", value: String(v) } : { type: "float", value: Number(v) }) : { type: "text", value: String(v) });
const said = (error: unknown) => {
  const { errcode = 0, message } = error as { errcode?: number; message: string };
  return { message, code: errcode === 5 ? "SQLITE_BUSY" : (errcode & 255) === 19 ? "SQLITE_CONSTRAINT" : "SQLITE_ERROR" };
};

class Line {
  readonly db: Sqlite;
  readonly texts = new Map<number, string>();
  constructor(file: string) { this.db = new DatabaseSync(file, { enableForeignKeyConstraints: false, timeout: 5000 }); }

  run({ sql, sql_id, args = [] }: Stmt) {
    const s = this.db.prepare(sql ?? this.texts.get(sql_id!)!);
    s.setReturnArrays(true);
    const cols = s.columns();
    const rows = cols.length ? s.all(...args.map(into)) : (s.run(...args.map(into)), []);
    const { n } = this.db.prepare("select changes() as n").get() as { n: number };
    return { cols: cols.map((c) => ({ name: c.name, decltype: c.type })), rows: rows.map((r) => r.map(outOf)), affected_row_count: n, last_insert_rowid: null };
  }
  answer(ask: Ask): object {
    if (ask.type === "execute") return { type: "execute", result: this.run(ask.stmt!) };
    if (ask.type === "store_sql") { this.texts.set(ask.sql_id!, ask.sql!); return { type: "store_sql" }; }
    if (ask.type === "close_sql") { this.texts.delete(ask.sql_id!); return { type: "close_sql" }; }
    if (ask.type === "close") { this.db.close(); return { type: "close" }; }
    if (ask.type !== "batch") throw new Error(`nobody asks for ${ask.type} here`);
    const results: (object | null)[] = [];
    const errors: (object | null)[] = [];
    const holds = (c: Cond): boolean => (c.type === "ok" ? results[c.step] !== null : c.type === "error" ? errors[c.step] !== null : c.type === "not" ? !holds(c.cond) : c.type === "and" ? c.conds.every(holds) : c.type === "or" ? c.conds.some(holds) : !this.db.isTransaction);
    for (const { condition, stmt } of ask.batch!.steps) {
      let result: object | null = null;
      let error: object | null = null;
      if (!condition || holds(condition)) try { result = this.run(stmt); } catch (e) { error = said(e); }
      results.push(result);
      errors.push(error);
    }
    return { type: "batch", result: { step_results: results, step_errors: errors } };
  }
}

export type Wire = Readonly<{
  db: ToolsDatabase;
  /** How often anything was sent since it was last asked. What goes at the same moment on two lines is one trip. */
  trips(): number;
  close(): void;
}>;

/** `client`: of the file database whose rows these are. */
export async function overTheWire(client: { execute(sql: string): Promise<{ rows: readonly unknown[] }> }): Promise<Wire> {
  const [{ file }] = (await client.execute("select file from pragma_database_list where name = 'main'")).rows as [{ file: string }];
  const lines = new Map<string, Line>();
  let next = 0;
  let trips = 0;
  let going = false;
  const fetch = async (request: Request): Promise<Response> => {
    const { baton, requests } = (await request.json()) as { baton?: string; requests: Ask[] };
    if (!going) { going = true; trips++; setTimeout(() => { going = false; }, 0); }
    const name = baton ?? `line ${next++}`;
    const line = lines.get(name) ?? new Line(file);
    lines.set(name, line);
    const results = requests.map((ask) => {
      try {
        const response = line.answer(ask);
        if (ask.type === "close") lines.delete(name);
        return { type: "ok", response };
      } catch (error) {
        return { type: "error", error: said(error) };
      }
    });
    await new Promise((ok) => setTimeout(ok, 2));
    return Response.json({ baton: lines.has(name) ? name : null, base_url: null, results });
  };
  const http = createClient({ url: "http://database.test", fetch });
  return {
    db: drizzle(http, { schema }) as unknown as ToolsDatabase,
    trips: () => { const n = trips; trips = 0; return n; },
    close: () => { http.close(); for (const line of lines.values()) line.db.close(); },
  };
}
