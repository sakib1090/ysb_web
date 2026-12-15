import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = path.join(root, ".mongodb-data");
fs.mkdirSync(dbPath, { recursive: true });

const replSet = await MongoMemoryReplSet.create({
  binary: {
    version: "7.0.14",
  },
  replSet: {
    name: "rs0",
    count: 1,
    storageEngine: "wiredTiger",
    dbName: "ysb",
  },
  instanceOpts: [
    {
      port: 27017,
      ip: "127.0.0.1",
      dbPath,
      storageEngine: "wiredTiger",
    },
  ],
});

const uri = replSet.getUri("ysb");
console.log(`[mongo] Local replica set ready: ${uri}`);
console.log(`[mongo] Data directory: ${dbPath}`);

const shutdown = async () => {
  console.log("[mongo] Stopping local replica set...");
  await replSet.stop({ doCleanup: false, force: false });
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
