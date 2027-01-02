import { uploadImage } from "./images.js";
import checkout from "./checkout.js";
import admin from "./admin.js";
import { readCatalog } from "./readCatalog.js";
import { User, Inquiry } from "./db.js";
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
  APP_ORIGIN,
  NODE_ENV,
  SUPABASE_URL: url,
  SUPABASE_BUCKET: bucket,
} = process.env;
const secure = NODE_ENV === "production";

const signingReady = Boolean(key && key.trim().length >= 32);
if (!signingReady) console.error("JWT_SECRET_INVALID: customer authentication disabled");

// Defer APP_ORIGIN validation to request time for better error handling in serverless
// Serverless functions can't fail at module load; they must handle errors at runtime
let cachedOrigin = null;
let originValidated = false;
let originValidationError = null;

function validateAndGetOrigin() {
  if (originValidated) {
    if (originValidationError) throw originValidationError;
    return cachedOrigin;
  }
  
  try {
    const origin = APP_ORIGIN?.trim().replace(/\/+$/, "") ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "");
    
    // Validate: must exist, must start with https in production, must be a valid URL origin
    if (!origin) {
      throw Object.assign(new Error("Check APP_ORIGIN and VERCEL_PROJECT_PRODUCTION_URL"), { code: "APP_ORIGIN_INVALID" });
    }
    
    if (secure) {
      if (!origin.startsWith("https://")) {
        throw Object.assign(new Error("Check APP_ORIGIN (must use https in production)"), { code: "APP_ORIGIN_INVALID" });
      }
      
      try {
        const url = new URL(origin);
        // Ensure the origin is in canonical form: scheme://host[:port]
        if (url.origin !== origin) {
          throw Object.assign(new Error("Check APP_ORIGIN (must be a valid origin in https://host:port format)"), { code: "APP_ORIGIN_INVALID" });
        }
      } catch (err) {
        if (err.code === "APP_ORIGIN_INVALID") throw err;
        throw Object.assign(new Error("Check APP_ORIGIN (must be a valid URL)"), { code: "APP_ORIGIN_INVALID" });
      }
    }
    
    cachedOrigin = origin;
    originValidated = true;
    return cachedOrigin;
  } catch (err) {
    originValidationError = err;
    originValidated = true;
    throw err;
  }
}
const options = { httpOnly: true, sameSite: "strict", secure, path: "/" };
const cookie = secure ? "__Host-loomex" : "loomex";
const dummy = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
const logo =
  url?.startsWith("https://") && 
  (() => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  })() && 
  bucket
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
    if (req.method === "POST") {
      try {
        const validOrigin = validateAndGetOrigin();
        const requestOrigin = req.get("origin");
        const xLoomexHeader = req.get("x-loomex");
        const hasValidContent =
          req.is("application/json") ||
          (["/admin/images", "/account/photo"].includes(req.path) &&
            req.is("application/octet-stream"));

        // For same-origin requests, origin header may be omitted by browser
        // In that case, we accept the request if it has valid content type and x-loomex header
        const isSameOrigin = !requestOrigin;
        const originValid = isSameOrigin || requestOrigin === validOrigin;

        console.debug("POST /api request check:", {
          path: req.path,
          validOrigin,
          requestOrigin,
          isSameOrigin,
          originValid,
          xLoomexHeader,
          contentType: req.get("content-type"),
          hasValidContent,
        });

        if (!originValid || xLoomexHeader !== "1" || !hasValidContent) {
          console.warn("POST request rejected for:", req.path, {
            originValid,
            xLoomex: xLoomexHeader === "1",
            validContent: hasValidContent,
          });
          return fail(res, 403, "Request origin or format rejected.");
        }
      } catch (err) {
        console.error("APP_ORIGIN validation failed:", err.code, err.message);
        return fail(res, 403, "Request origin or format rejected.");
      }
    }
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
// Only customer sessions and checkout depend on the JWT signing key.
app.use(["/api/auth", "/api/account", "/api/checkout"], (req, res, next) => {
  if (signingReady) return next();
  if (req.method === "GET" && req.originalUrl.split("?")[0] === "/api/auth/me" && !req.cookies[cookie])
    return res.json({ data: null });
  res.set("Retry-After", "60");
  return fail(res, 503, "Customer sign-in is temporarily unavailable.");
});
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
    "name email billing avatar sessionVersion",
  );
}
app.get("/api/auth/me", async (req, res) => {
  const u = await currentUser(req);
  res.json({ data: u ? profile(u) : null });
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
// Only successful public catalog responses may be revalidated by browsers.
app.get(["/api/products", "/api/products/:id"], async (req, res) => {
  const data = await readCatalog(req.params.id);
  if (!data) return fail(res, 404, "This design is unavailable.");
  res.set("Cache-Control", "public, max-age=0, must-revalidate").json({ data });
});
let userIndexes;
function startSession(res, user) {
  if (!key || key.trim().length < 32) {
    console.error("JWT_SECRET missing or invalid; cannot create session");
    return fail(res, 500, "Session creation failed. Please check server configuration.");
  }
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
    .json({ data: {name:user.name,email:user.email,avatar:user.avatar} });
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
function profile(u) {
  return { _id: u.id, name: u.name, email: u.email, avatar: u.avatar };
}
app.use(
  "/api/account",
  rateLimit({
    windowMs: 900000,
    limit: 20,
    message: { error: "Please try again later." },
  }),
  async (req, res, next) => {
    const u = await currentUser(req);
    if (!u) return fail(res, 401, "Please log in again.");
    req.profileUser = u;
    req.accountFilter = {
      _id: u.id,
      blocked: { $ne: true },
      sessionVersion: u.sessionVersion || { $in: [null, 0] },
    };
    next();
  },
);
async function updateProfile(req, res, fields) {
  const u = await User.findOneAndUpdate(
    req.accountFilter,
    { $set: fields },
    { returnDocument: "after", runValidators: true },
  );
  if (!u) return fail(res, 401, "Please log in again.");
  res.json({ data: profile(u) });
}
app.post(
  "/api/account/photo",
  express.raw({ type: "application/octet-stream", limit: "5mb" }),
  (req, res) => {
    req.saveAvatar = (avatar) => updateProfile(req, res, { avatar });
    return uploadImage(req, res);
  },
);
app.post("/api/account/profile", (req, res) => {
  const { name, email } = req.body || {};
  if (
    email !== undefined ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 80
  )
    return fail(res, 400, "Only your display name can be edited here.");
  return updateProfile(req, res, { name: name.trim() });
});
app.post(
  "/api/account/password",
  rateLimit({
    windowMs: 900000,
    limit: 6,
    message: { error: "Please wait before trying again." },
  }),
  async (req, res) => {
    const { current, password } = req.body || {};
    if (
      typeof current !== "string" ||
      Buffer.byteLength(current) > 72 ||
      typeof password !== "string" ||
      !password.trim() ||
      [...password].length < 8 ||
      Buffer.byteLength(password) > 72 ||
      password === current
    )
      return fail(
        res,
        400,
        "Choose a different password with at least 8 characters and at most 72 bytes.",
      );
    const old = await User.findOne(req.accountFilter).select("+passwordHash");
    if (!old || !(await bcrypt.compare(current, old.passwordHash)))
      return fail(res, 400, "Current password is incorrect.");
    const u = await User.findOneAndUpdate(
      { ...req.accountFilter, passwordHash: old.passwordHash },
      {
        $set: { passwordHash: await bcrypt.hash(password, 12) },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    );
    if (!u) return fail(res, 401, "Please log in again.");
    startSession(res, u);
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
