import { readFile } from "node:fs/promises";

const schemaUrl = new URL("../db/schema.sql", import.meta.url);

let ready = null;

async function openPostgres(url) {
  const { default: pg } = await import("pg");
  const local = /localhost|127\.0\.0\.1/.test(url);
  const pool = new pg.Pool({
    connectionString: url,
    max: 3,
    ssl: local ? false : { rejectUnauthorized: false }
  });
  return {
    kind: "postgres",
    async query(text, params = []) {
      const res = await pool.query(text, params);
      return res.rows;
    },
    async exec(text) {
      await pool.query(text);
    },
    async close() {
      await pool.end();
    }
  };
}

async function openPglite(dir) {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = dir ? new PGlite(dir) : new PGlite();
  await db.waitReady;
  return {
    kind: "pglite",
    async query(text, params = []) {
      const res = await db.query(text, params);
      return res.rows;
    },
    async exec(text) {
      await db.exec(text);
    },
    async close() {
      await db.close();
    }
  };
}

export async function connect(options = {}) {
  const url = options.url ?? process.env.DATABASE_URL;
  const db = url ? await openPostgres(url) : await openPglite(options.dir ?? process.env.PGLITE_DIR);
  if (options.migrate !== false) await migrate(db);
  return db;
}

export async function migrate(db) {
  const sql = await readFile(schemaUrl, "utf8");
  await db.exec(sql);
}

export function getDb() {
  if (!ready) {
    ready = (async () => {
      const db = await connect();
      if (db.kind === "pglite") {
        const { seedIfEmpty } = await import("./seed.js");
        await seedIfEmpty(db);
      }
      return db;
    })().catch(err => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
