import { connect, User } from "./db.js";
import { input, password } from "@inquirer/prompts";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import validator from "validator";
if (process.env.NODE_ENV !== "development") throw Error("Development only");
const name = (await input({ message: "Name" })).trim();
const email = (await input({ message: "Email" })).trim().toLowerCase();
const pass = await password({
  message: "Password (12+ characters, max 72 bytes)",
  mask: true,
});
if (
  !name ||
  !validator.isEmail(email) ||
  pass.length < 12 ||
  Buffer.byteLength(pass) > 72
)
  throw Error("Check name, email and password length");
try {
  await connect();
  await User.init();
  await User.create({ name, email, passwordHash: await bcrypt.hash(pass, 12) });
  console.log("User created");
} catch {
  console.error("Check MongoDB, field lengths and duplicate email");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
