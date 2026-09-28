import { OpenAIEmbeddings } from "@langchain/openai";
import pg from "pg";
import type { CatalogVersion } from "./storage.ts";
import { searchCatalog } from "../domain/retrieval.ts";
import { compatible } from "../domain/match.ts";
import { normalize } from "../domain/normalize.ts";
export function embeddingModel() {
  if (!process.env.EMBEDDING_API_KEY)
    throw new Error("Configure EMBEDDING_API_KEY");
  return new OpenAIEmbeddings({
    apiKey: process.env.EMBEDDING_API_KEY,
    model: process.env.EMBEDDING_MODEL ?? "text-embedding-3-small",
    dimensions: 1024,
    timeout: 20000,
    maxRetries: 1,
    configuration: process.env.EMBEDDING_BASE_URL
      ? { baseURL: process.env.EMBEDDING_BASE_URL }
      : undefined,
  });
}
export function vectorLiteral(values: number[]) {
  if (values.length !== 1024 || values.some((v) => !Number.isFinite(v)))
    throw new Error("Expected a finite 1024-dimensional embedding");
  return "[" + values.join(",") + "]";
}
export async function hybridSearch(
  workspaceId: string,
  catalog: CatalogVersion,
  query: string,
) {
  const lexical = searchCatalog(query, catalog.items, 20);
  if (
    /\bBQ-\d{4}\b/i.test(query) ||
    !process.env.DATABASE_URL ||
    !process.env.EMBEDDING_API_KEY
  )
    return { mode: "lexical", hits: lexical.slice(0, 6) };
  const embedding = await embeddingModel().embedQuery(query);
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 10000,
  });
  try {
    const result = await pool.query(
      "SELECT product_id,1-(embedding <=> $3::vector) AS similarity FROM product_embeddings WHERE workspace_id=$1 AND catalog_version=$2 ORDER BY embedding <=> $3::vector LIMIT 20",
      [workspaceId, catalog.id, vectorLiteral(embedding)],
    );
    const scores = new Map(lexical.map((hit) => [hit.item.id, hit.score]));
    const spec = normalize(query);
    const hits = result.rows
      .map((row) => {
        const item = catalog.items.find((p) => p.id === row.product_id);
        if (!item || !compatible(spec, item.spec)) return undefined;
        return {
          item,
          score:
            0.6 * Number(row.similarity) + 0.4 * (scores.get(item.id) ?? 0),
        };
      })
      .filter(
        (hit): hit is NonNullable<typeof hit> =>
          Boolean(hit) && hit!.score >= 0.35,
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    return { mode: "hybrid", hits };
  } finally {
    await pool.end();
  }
}
