CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS product_embeddings (
 workspace_id text NOT NULL,
 catalog_version text NOT NULL,
 product_id text NOT NULL,
 embedding vector(1024) NOT NULL,
 PRIMARY KEY (workspace_id, catalog_version, product_id)
);
CREATE INDEX IF NOT EXISTS product_embeddings_scope ON product_embeddings(workspace_id,catalog_version);
CREATE INDEX IF NOT EXISTS product_embeddings_hnsw ON product_embeddings USING hnsw (embedding vector_cosine_ops);
