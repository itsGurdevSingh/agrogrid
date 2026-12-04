import "server-only";
import { MongoClient, type Db } from "mongodb";

/**
 * One MongoDB client per server instance. On Vercel, a warm function reuses it across requests,
 * so the free cluster's connection limit is not used up.
 */
const globalForMongo = globalThis as unknown as { agrogridMongo?: Promise<MongoClient> };

export const DB_NAME = process.env.MONGODB_DB ?? "agrogrid";

export function isBackendConfigured(): boolean {
  return typeof process.env.MONGODB_URI === "string" && process.env.MONGODB_URI.length > 0;
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (uri === undefined || uri === "") throw new Error("MONGODB_URI is not set");
  if (globalForMongo.agrogridMongo === undefined) {
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
    globalForMongo.agrogridMongo = client.connect().catch((err: unknown) => {
      globalForMongo.agrogridMongo = undefined;
      throw err;
    });
  }
  const client = await globalForMongo.agrogridMongo;
  return client.db(DB_NAME);
}
