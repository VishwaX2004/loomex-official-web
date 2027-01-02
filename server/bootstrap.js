import { connect } from "./db.js";
import { Admin } from "./admin.js";
import { readFileSync } from "node:fs";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
if (process.env.NODE_ENV !== "development" || !process.env.LOOMEX_PASSWORD_FILE)
  throw Error("Development setup only");
try {
  await connect();
  const password = readFileSync(
    process.env.LOOMEX_PASSWORD_FILE,
    "utf8",
  ).trim();
  if (!password || mongoose.connection.name !== "loomex")
    throw Error("Check setup");
  await Admin.createIndexes();
  if (
    !(await Admin.exists({ $or: [{ owner: true }, { username: "admin" }] }))
  ) {
    await Admin.create({
      name: "Loomex Owner",
      username: "admin",
      passwordHash: await bcrypt.hash(password, 12),
      owner: true,
      change: true,
    });
    console.log("Created owner");
  }
  const owner = await Admin.findOne({ username: "admin", owner: true }).select(
    "+passwordHash",
  );
  console.log(
    "Owner hash verified",
    !!owner && (await bcrypt.compare(password, owner.passwordHash)),
    "rotation required",
    owner?.change,
  );
} catch (e) {
  console.error(e.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
