import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Pool } from "pg";
import demo from "../../data/catalog.json" with { type: "json" };
import { CatalogSchema, type Product } from "../domain/catalog.ts";
import type { Quote } from "../domain/quote.ts";
export interface CatalogVersion {
  id: string;
  createdAt: string;
  name: string;
  items: Product[];
}
export interface Job {
  id: string;
  key: string;
  name: string;
  rows: import("../domain/estimate.ts").EstimateRow[];
  status: "pending" | "running" | "done" | "failed";
  processed: number;
  attempts: number;
  quoteId?: string;
  error?: string;
  leaseUntil?: number;
  createdAt: string;
  catalog: CatalogVersion;
}
export interface Workspace {
  workerHeartbeat?: string;
  catalog: CatalogVersion;
  versions: CatalogVersion[];
  quotes: Quote[];
  jobs: Job[];
  usage: number[];
  events: Array<{
    id: string;
    kind: string;
    quoteId: string;
    at: string;
    deliveredAt?: string;
  }>;
}
export interface User {
  email: string;
  passwordHash: string;
  workspaceId: string;
}
export interface Store {
  read(id: string): Promise<Workspace>;
  mutate<T>(id: string, fn: (state: Workspace) => T): Promise<T>;
  ids(): Promise<string[]>;
  user(email: string): Promise<User | undefined>;
  createUser(user: User): Promise<void>;
}
export function emptyWorkspace(): Workspace {
  return {
    catalog: {
      id: "demo-v1",
      createdAt: "2026-09-07T00:00:00Z",
      name: "Демонстрационный каталог",
      items: CatalogSchema.parse(demo),
    },
    versions: [],
    quotes: [],
    jobs: [],
    usage: [],
    events: [],
  };
}
function validId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("Invalid workspace");
}
export class SqliteStore implements Store {
  private db: DatabaseSync;
  constructor(
    filename = path.join(process.cwd(), ".data", "construction-equipment-selection-service.sqlite"),
  ) {
    if (filename !== ":memory:")
      mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;");
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY,passwordHash TEXT NOT NULL,workspaceId TEXT NOT NULL);",
    );
  }
  async read(id: string) {
    validId(id);
    const row = this.db
      .prepare("SELECT data FROM workspaces WHERE id=?")
      .get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as Workspace) : emptyWorkspace();
  }
  async mutate<T>(id: string, fn: (state: Workspace) => T): Promise<T> {
    validId(id);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const row = this.db
        .prepare("SELECT data FROM workspaces WHERE id=?")
        .get(id) as { data: string } | undefined;
      const state: Workspace = row ? JSON.parse(row.data) : emptyWorkspace();
      const result = fn(state);
      this.db
        .prepare(
          "INSERT INTO workspaces(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
        )
        .run(id, JSON.stringify(state));
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  async ids() {
    return (
      this.db.prepare("SELECT id FROM workspaces").all() as { id: string }[]
    ).map((row) => row.id);
  }
  async user(email: string) {
    return this.db
      .prepare("SELECT email,passwordHash,workspaceId FROM users WHERE email=?")
      .get(email) as unknown as User | undefined;
  }
  async createUser(user: User) {
    this.db
      .prepare(
        "INSERT INTO users(email,passwordHash,workspaceId) VALUES (?,?,?)",
      )
      .run(user.email, user.passwordHash, user.workspaceId);
  }
  close() {
    this.db.close();
  }
}
export class PostgresStore implements Store {
  private pool: Pool;
  constructor(pool: Pool) {
    this.pool = pool;
  }
  async read(id: string) {
    validId(id);
    const result = await this.pool.query(
      "SELECT data FROM app_workspaces WHERE id=$1",
      [id],
    );
    return (result.rows[0]?.data ?? emptyWorkspace()) as Workspace;
  }
  async mutate<T>(id: string, fn: (state: Workspace) => T): Promise<T> {
    validId(id);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO app_workspaces(id,data) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING",
        [id, JSON.stringify(emptyWorkspace())],
      );
      const result = await client.query(
        "SELECT data FROM app_workspaces WHERE id=$1 FOR UPDATE",
        [id],
      );
      const state = result.rows[0].data as Workspace;
      const value = fn(state);
      await client.query(
        "UPDATE app_workspaces SET data=$2::jsonb,updated_at=now() WHERE id=$1",
        [id, JSON.stringify(state)],
      );
      await client.query("COMMIT");
      return value;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  async ids() {
    return (await this.pool.query("SELECT id FROM app_workspaces")).rows.map(
      (row) => String(row.id),
    );
  }
  async user(email: string) {
    const result = await this.pool.query(
      'SELECT email,password_hash AS "passwordHash",workspace_id AS "workspaceId" FROM app_users WHERE email=$1',
      [email],
    );
    return result.rows[0] as User | undefined;
  }
  async createUser(user: User) {
    await this.pool.query(
      "INSERT INTO app_users(email,password_hash,workspace_id) VALUES($1,$2,$3)",
      [user.email, user.passwordHash, user.workspaceId],
    );
  }
}
const globalStore = globalThis as typeof globalThis & {
  aquaStore?: Promise<Store>;
};
export function getStore(): Promise<Store> {
  if (!globalStore.aquaStore)
    globalStore.aquaStore = (async () => {
      if (process.env.DATABASE_URL) {
        const { Pool } = await import("pg");
        return new PostgresStore(
          new Pool({
            connectionString: process.env.DATABASE_URL,
            max: 5,
            idleTimeoutMillis: 10000,
            connectionTimeoutMillis: 10000,
          }),
        );
      }
      if (
        process.env.NODE_ENV === "production" &&
        !process.env.ALLOW_LOCAL_STORAGE
      )
        throw new Error(
          "Configure DATABASE_URL or explicitly ALLOW_LOCAL_STORAGE for a persistent single-host installation",
        );
      return new SqliteStore(process.env.SQLITE_PATH || undefined);
    })();
  return globalStore.aquaStore;
}
