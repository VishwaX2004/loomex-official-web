import checkout from "./checkout.js";
import admin from "./admin.js";
import { User, Product, Inquiry } from "./db.js";
import mongoose from "mongoose";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import validator from "validator";
import { rateLimit } from "express-rate-limit";
import { randomBytes } from "node:crypto";
const {
  JWT_SECRET: key,
  APP_ORIGIN: origin,
  NODE_ENV,
  SUPABASE_URL: url,
  SUPABASE_BUCKET: bucket,
} = process.env;
if (!origin || !key || key.length < 32)
  throw Error("Configure APP_ORIGIN and JWT_SECRET");
const secure = NODE_ENV === "production";
if (secure && !origin.startsWith("https://")) throw Error("HTTPS required");
const options = { httpOnly: true, sameSite: "strict", secure, path: "/" };
const cookie = secure ? "__Host-loomex" : "loomex";
const dummy = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
const logo =
  url && bucket
    ? new URL(
        "/storage/v1/object/public/" + encodeURIComponent(bucket) + "/logo.png",
        url,
      ).href
    : null;
export const app = express();
app.set("trust proxy", "loopback");
const fail = (res, status, error) => res.status(status).json({ error });
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { "img-src": ["'self'", "https:", "data:"] },
    },
  }),
  cookieParser(),
);
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method === "POST" &&
      (req.get("origin") !== origin ||
        req.get("x-loomex") !== "1" ||
        !(
          req.is("application/json") ||
          (req.path === "/admin/images" && req.is("application/octet-stream"))
        ))
    )
      return fail(res, 403, "Request origin or format rejected.");
    next();
  },
  express.json({ limit: "32kb" }),
);
app.use("/api/admin", admin);
const ready = () => mongoose.connection.readyState === 1;
app.get("/api/health", (req, res) =>
  res.json({ data: { database: ready(), logo } }),
);
app.post("/api/auth/logout", (req, res) =>
  res.clearCookie(cookie, options).json({ data: null }),
);
async function currentUser(req) {
  let id, version;
  try {
    const claims = jwt.verify(req.cookies[cookie], key, {
      algorithms: ["HS256"],
    });
    id = claims.sub;
    version = claims.version ?? 0;
  } catch {
    return null;
  }
  return User.findOne(
    {
      _id: id,
      blocked: { $ne: true },
      sessionVersion: version || { $in: [null, 0] },
    },
    "name email billing",
  );
}
app.get("/api/auth/me", async (req, res) => {
  const u = await currentUser(req);
  res.json({ data: u ? { _id: u.id, name: u.name, email: u.email } : null });
});
app.use(
  "/api/checkout",
  async (req, res, next) => {
    req.buyer = await currentUser(req);
    if (!req.buyer) return fail(res, 401, "Please log in again.");
    next();
  },
  checkout,
);
app.post(
  "/api/contact",
  rateLimit({
    windowMs: 900000,
    limit: 5,
    message: { error: "Please wait 15 minutes before sending more messages." },
  }),
  async (req, res) => {
    const { name, email, message } = req.body || {};
    if (![name, email, message].every((v) => typeof v === "string" && v.trim()))
      return fail(res, 400, "Complete all three fields.");
    const entry = new Inquiry({ name, email, message });
    try {
      await entry.save();
    } catch (err) {
      if (err instanceof mongoose.Error.ValidationError)
        return fail(res, 400, "Check your email and message length.");
      throw err;
    }
    res.status(201).json({ data: { received: true } });
  },
);
app.get("/api/products", async (req, res) =>
  res.json({
    data: await Product.find({ active: true }).sort({ createdAt: -1 }).lean(),
  }),
);
app.get("/api/products/featured", async (req, res) =>
  res.json({
    data: await Product.find({ active: true })
      .sort({ createdAt: -1 })
      .limit(12),
  }),
);
app.get("/api/products/:id", async (req, res) => {
  const { id } = req.params;
  const item = mongoose.isObjectIdOrHexString(id)
    ? await Product.findOne({ _id: id, active: true }).select("-__v")
    : null;
  if (!item) return fail(res, 404, "This design is unavailable.");
  res.json({ data: item });
});
let userIndexes;
function startSession(res, user) {
  res
    .cookie(
      cookie,
      jwt.sign({ sub: user.id, version: user.sessionVersion ?? 0 }, key, {
        expiresIn: "2h",
      }),
      {
        ...options,
        maxAge: 7200000,
      },
    )
    .json({ data: { name: user.name, email: user.email } });
}
app.post(
  "/api/auth/register",
  rateLimit({
    windowMs: 900000,
    limit: 6,
    message: { error: "Try again in 15 minutes." },
  }),
  async (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 80)
      return fail(res, 400, "Enter your name.");
    if (
      typeof email !== "string" ||
      email.trim().length > 180 ||
      !validator.isEmail(email.trim())
    )
      return fail(res, 400, "Enter a valid email address.");
    if (
      typeof password !== "string" ||
      [...password].length < 8 ||
      !password.trim() ||
      Buffer.byteLength(password) > 72
    )
      return fail(res, 400, "Use at least 8 characters and up to 72 bytes.");
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      userIndexes ??= User.createIndexes().catch((err) => {
        userIndexes = undefined;
        throw err;
      });
      await userIndexes;
      const user = await User.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
      });
      startSession(res.status(201), user);
    } catch (err) {
      if (err.code === 11000)
        return fail(res, 409, "Try logging in or use another email.");
      throw err;
    }
  },
);
app.post(
  "/api/auth/login",
  rateLimit({
    windowMs: 900000,
    limit: 10,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  }),
  async (req, res) => {
    const { email, password } = req.body || {};
    if (
      typeof email !== "string" ||
      email.trim().length > 180 ||
      !validator.isEmail(email.trim()) ||
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(password) > 72
    )
      return fail(res, 400, "Check your email and password.");
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+passwordHash");
    const match = await bcrypt.compare(password, user?.passwordHash || dummy);
    if (!match || !user || user.blocked)
      return fail(res, 401, "Incorrect email or password.");
    startSession(res, user);
  },
);
app.use("/api", (req, res) => fail(res, 404, "Unknown endpoint"));
app.use((err, req, res, next) => {
  if (err.status === 400 || err.status === 413)
    return fail(res, err.status, "Invalid request.");
  fail(
    res,
    ready() ? 500 : 503,
    ready()
      ? "Request failed. Please try again."
      : "Database unavailable. Please try again shortly.",
  );
});
