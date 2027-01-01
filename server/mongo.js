import { MongoMemoryServer } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dbPath = resolve(".mongo");
mkdirSync(dbPath, { recursive: true });
const db = new MongoMemoryServer({
  instance: {
    dbPath,
    port: 27018,
    ip: "127.0.0.1",
    storageEngine: "wiredTiger",
  },
});
await db.start(true);
console.log(db.getUri("loomex"));
process.on("SIGINT", async () => {
  await db.stop({ doCleanup: false });
  process.exit();
});
