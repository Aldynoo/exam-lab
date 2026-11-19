import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = {
  pool?: pg.Pool;
  local?: Promise<PGlite>;
  seeded?: boolean;
  queue?: Promise<unknown>;
};

const g = globalThis as typeof globalThis & { __examlabDb?: GlobalDb };
g.__examlabDb ??= {};

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__examlabDb!.pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
    });
    return (await g.__examlabDb!.pool.query(text, params)).rows as T[];
  }

  // Serialize local PGlite access so concurrent Next.js requests share one DB.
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

async function startLocal(): Promise<PGlite> {
  // In-memory PGlite for local/dev (survives HMR via globalThis).
  // Published apps use Postgres via DATABASE_URL.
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

export async function ensureSeeded(): Promise<void> {
  if (g.__examlabDb!.seeded) return;
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from teachers",
  );
  if (Number(rows[0]?.count ?? 0) > 0) {
    g.__examlabDb!.seeded = true;
    return;
  }
  const { seedDemoData } = await import("./seed");
  await seedDemoData();
  g.__examlabDb!.seeded = true;
}
