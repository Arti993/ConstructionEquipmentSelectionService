import { readFile } from "node:fs/promises";
import pg from "pg";
const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url)
  throw new Error("Set MIGRATION_DATABASE_URL (direct Postgres connection)");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const sql = await readFile(
    new URL("../database/migrations/0001_workspace.sql", import.meta.url),
    "utf8",
  );
  await client.query("BEGIN");
  await client.query(sql);
  await client.query("COMMIT");
  console.log("Workspace migration applied");
} finally {
  await client.end();
}
