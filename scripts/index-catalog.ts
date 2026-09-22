import { readFile } from "node:fs/promises";
import pg from "pg";
import { getStore } from "../src/server/storage.ts";
import { embeddingModel, vectorLiteral } from "../src/server/rag.ts";
const workspaceId = process.argv[2];
if (!workspaceId || !/^[a-zA-Z0-9_-]{1,80}$/.test(workspaceId))
  throw new Error("Usage: npm run rag:index -- WORKSPACE_ID");
if (!process.env.DATABASE_URL) throw new Error("PostgreSQL is required");
const pool = new pg.Pool({
  connectionString:
    process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL,
  max: 1,
});
try {
  await pool.query(
    await readFile(
      new URL("../database/migrations/0002_vectors.sql", import.meta.url),
      "utf8",
    ),
  );
  const catalog = (await (await getStore()).read(workspaceId)).catalog,
    model = embeddingModel();
  for (const product of catalog.items) {
    const vector = vectorLiteral(await model.embedQuery(product.name));
    await pool.query(
      "INSERT INTO product_embeddings(workspace_id,catalog_version,product_id,embedding) VALUES($1,$2,$3,$4::vector) ON CONFLICT(workspace_id,catalog_version,product_id) DO UPDATE SET embedding=excluded.embedding",
      [workspaceId, catalog.id, product.id, vector],
    );
  }
  console.log(
    "Indexed " + catalog.items.length + " products for catalogue " + catalog.id,
  );
} finally {
  await pool.end();
}
