import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = {
  pool?: pg.Pool;
  local?: Promise<{
    query: <T>(text: string, params?: unknown[]) => Promise<{ rows: T[] }>;
    exec: (sql: string) => Promise<unknown>;
  }>;
  ready?: boolean;
  queue?: Promise<unknown>;
};

const g = globalThis as typeof globalThis & { __examlabDb?: GlobalDb };
g.__examlabDb ??= {};

/** Supabase and other hosted Postgres servers require TLS. */
export function postgresSsl(connectionString: string): pg.ConnectionConfig["ssl"] {
  if (
    /supabase\.(co|com)/i.test(connectionString) ||
    /sslmode=require/i.test(connectionString) ||
    process.env.PGSSL === "require"
  ) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__examlabDb!.pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: process.env.VERCEL ? 1 : 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      ssl: postgresSsl(databaseUrl),
    });
    return (await g.__examlabDb!.pool.query(text, params)).rows as T[];
  }

  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is missing. On Vercel, set it to the Supabase Postgres connection string.",
    );
  }

  const run = async () => {
    g.__examlabDb!.local ??= startLocal().catch((error: unknown) => {
      g.__examlabDb!.local = undefined;
      throw error;
    });
    const db = await g.__examlabDb!.local;
    return (await db.query<T>(text, params)).rows;
  };

  const previous = g.__examlabDb!.queue ?? Promise.resolve();
  let release!: () => void;
  g.__examlabDb!.queue = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    await previous.catch(() => undefined);
    return await run();
  } finally {
    release();
  }
}

async function startLocal() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  const migrationsDir = path.join(process.cwd(), "migrations");
  const files = (await readdir(migrationsDir).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), "utf8"));
  }
  return db;
}

/** Ensures schema is available. Does not create users or passwords. */
export async function ensureReady(): Promise<void> {
  if (g.__examlabDb!.ready) return;
  await sql("select 1 as ok");
  await sql("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS username TEXT");
  await sql(
    "CREATE UNIQUE INDEX IF NOT EXISTS teachers_username_lower_uidx ON teachers (lower(username))",
  );
  await sql(
    "ALTER TABLE teachers ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'professor'",
  );
  await sql(
    "ALTER TABLE teachers ADD COLUMN IF NOT EXISTS professor_id TEXT REFERENCES teachers(id) ON DELETE SET NULL",
  );
  await sql(
    "ALTER TABLE tests ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT ''",
  );
  g.__examlabDb!.ready = true;
}
