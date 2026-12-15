import "server-only";
import { MongoClient, type Db, type ClientSession } from "mongodb";

/**
 * One MongoClient per server process (reused across hot reloads in development).
 * Credentials come only from DATABASE_URL — never hard-code them.
 */
type Cache = { client: MongoClient | null; promise: Promise<MongoClient> | null; indexed: boolean; failedAt?: number; failure?: unknown };
const g = globalThis as unknown as { __ysbMongo?: Cache };
const cache: Cache = (g.__ysbMongo ??= { client: null, promise: null, indexed: false });

export class DatabaseConfigError extends Error {}

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseConfigError("DATABASE_URL is not set. Copy .env.example to apps/web/.env.local and add your MongoDB connection string.");
  if (!/^mongodb(\+srv)?:\/\//.test(url)) throw new DatabaseConfigError("DATABASE_URL must be a mongodb:// or mongodb+srv:// connection string.");
  return url;
}

export function databaseName() {
  if (process.env.DATABASE_NAME) return process.env.DATABASE_NAME;
  const path = new URL(databaseUrl().replace(/^mongodb(\+srv)?:/, "http:")).pathname.replace(/^\//, "");
  return path || "ysb";
}

/** After a failed connection, fail fast for this long instead of making every request wait for a timeout. */
const RETRY_AFTER_MS = 10_000;

export async function getClient(): Promise<MongoClient> {
  if (cache.client) return cache.client;
  if (!cache.promise && cache.failedAt && Date.now() - cache.failedAt < RETRY_AFTER_MS) throw cache.failure;
  cache.promise ??= new MongoClient(databaseUrl(), {
    appName: process.env.YSB_APP === "admin" ? "ysb-admin" : "ysb-web",
    maxPoolSize: Number(process.env.DATABASE_POOL_SIZE ?? 20),
    serverSelectionTimeoutMS: 8000,
    retryWrites: true,
    ignoreUndefined: true, // never persist `undefined` as null
  })
    .connect()
    .then((c) => ((cache.failedAt = undefined), (cache.client = c)))
    .catch((e) => {
      cache.promise = null;
      cache.failedAt = Date.now();
      cache.failure = e;
      throw e;
    });
  return cache.promise;
}

export async function getDb(): Promise<Db> {
  const db = (await getClient()).db(databaseName());
  if (!cache.indexed && process.env.YSB_SKIP_INDEX_SYNC !== "1") {
    cache.indexed = true;
    // Lazily ensure indexes/validators once per process. Failures are logged, not fatal.
    const { ensureSchema } = await import("./schema");
    ensureSchema(db).catch((e) => {
      cache.indexed = false;
      console.error("[db] ensureSchema failed", e);
    });
  }
  return db;
}

/**
 * Run `fn` inside a multi-document transaction (requires a replica set / Atlas).
 * Atlas clusters always support this; a standalone local mongod does not.
 */
export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const client = await getClient();
  const session = client.startSession();
  try {
    let out: T | undefined;
    await session.withTransaction(async () => {
      out = await fn(session);
    });
    return out as T;
  } finally {
    await session.endSession();
  }
}

export async function closeDb() {
  if (cache.client) await cache.client.close();
  cache.client = null;
  cache.promise = null;
  cache.indexed = false;
}
