import { MongoClient, ServerApiVersion } from "mongodb";
import { env } from "./env.js";

/**
 * Single MongoClient instance per Node.js process (Section 10 lifecycle).
 * - Cached connection promise reused across all requests and serverless invocations.
 * - Never closed per-request or inside middleware/finally blocks.
 * - If initial connect fails, resets the cached promise ONLY if it is still the active one.
 */
let client = null;
let clientPromise = null;
let dbInstance = null;
let indexesPromise = null;

function getClient() {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI environment variable is not set");
  }
  if (!client) {
    client = new MongoClient(env.mongodbUri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });
  }
  return client;
}

async function ensureIndexes(db) {
  if (!indexesPromise) {
    const currentIndexes = (async () => {
      await Promise.all([
        db.collection("tuitions").createIndex({ approvalStatus: 1, isActive: 1, createdAt: -1 }),
        db.collection("tuitions").createIndex({ tutorEmail: 1, createdAt: -1 }),
        db.collection("applications").createIndex(
          { tuitionId: 1, studentEmail: 1 },
          { unique: true },
        ),
        db.collection("applications").createIndex({ tutorEmail: 1, appliedAt: -1 }),
        db.collection("applications").createIndex({ studentEmail: 1, appliedAt: -1 }),
        db.collection("payments").createIndex(
          { stripeSessionId: 1 },
          { unique: true },
        ),
      ]);
    })();

    indexesPromise = currentIndexes;
    currentIndexes.catch(() => {
      if (indexesPromise === currentIndexes) {
        indexesPromise = null;
      }
    });
  }
  return indexesPromise;
}

export async function connectDB() {
  if (dbInstance) {
    return dbInstance;
  }

  if (!clientPromise) {
    const mongoClient = getClient();
    const currentPromise = mongoClient.connect();
    clientPromise = currentPromise;

    currentPromise.catch(() => {
      if (clientPromise === currentPromise) {
        clientPromise = null;
      }
    });
  }

  const connectedClient = await clientPromise;
  const db = connectedClient.db(env.mongodbDatabase);
  await ensureIndexes(db);
  dbInstance = db;
  return dbInstance;
}

export async function getDb() {
  return connectDB();
}

export async function getCollections() {
  const db = await connectDB();
  return {
    users: db.collection("users"),
    tuitions: db.collection("tuitions"),
    applications: db.collection("applications"),
    payments: db.collection("payments"),
  };
}

/**
 * Only call on graceful shutdown of a persistent Node.js server.
 * Never call inside request handlers, middleware, or finally blocks.
 */
export async function closeDB() {
  if (!client) return;
  const activeClient = client;
  client = null;
  clientPromise = null;
  dbInstance = null;
  indexesPromise = null;
  await activeClient.close();
}
