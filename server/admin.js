import { uploadImage } from "./images.js";
import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { randomBytes, createHash } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { Product, User, Inquiry } from "./db.js";

const text = { type: String, required: true, trim: true, maxLength: 180 };
const secret = { type: String, select: false };
export const Admin = mongoose.models.Admin || mongoose.model(
  "Admin",
  new mongoose.Schema(
    {
      username: {
        ...text,
        unique: true,
        lowercase: true,
        match: /^[a-z0-9_.-]{3,40}$/,
      },
      name: text,
      blocked: { type: Boolean, default: false },
      passwordHash: { ...secret, required: true },
      session: secret,
      expires: { type: Date, select: false },
      change: Boolean,
      owner: Boolean,
    },
    { timestamps: true, optimisticConcurrency: true },
  ),
);
const line = new mongoose.Schema(
  {
    name: text,
    productId: String,
    variant: String,
    quantity: {
      type: Number,
      min: 1,
      max: 10000,
      validate: Number.isInteger,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      max: 100000000,
      validate: Number.isFinite,
    },
  },
  { _id: false },
);
const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, sparse: true },
    draft: { type: String, unique: true, sparse: true },
    buyer: mongoose.Schema.Types.ObjectId,
    delivery: Number,
    method: String,
    customer: text,
    contact: text,
    address: String,
    notes: String,
    currency: { ...text, uppercase: true, match: /^[A-Z]{3}$/ },
    lines: [line],
    total: Number,
    paidAt: Date,
    status: {
      type: String,
      enum: ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"],
      default: "Pending",
    },
    payment: {
      type: String,
      enum: ["Unpaid", "Paid", "Refunded"],
      default: "Unpaid",
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);
orderSchema.index({ payment: 1, paidAt: -1 });
orderSchema.index({ createdAt: -1 });
export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
const models = {
  products: Product,
  users: User,
  orders: Order,
  admins: Admin,
  inquiries: Inquiry,
};
const fields = {
  products:
    "name category description stock price discountedPrice currency colors sizes fabric fit care sizeGuide imageUrls badge active preview",
  orders: "customer contact address notes currency lines status payment",
  users: "name email",
  admins: "username name",
  inquiries: "",
};
const router = express.Router();
export default router;
const secure = process.env.NODE_ENV === "production",
  cookie = "loomexStaff",
  options = { httpOnly: true, secure, sameSite: "strict", path: "/api/admin" };
const digest = (v) => createHash("sha256").update(v).digest("hex");
const ok = (res, data) => res.json({ data }),
  bad = (res, error, status = 400) => res.status(status).json({ error });
const info = (a) => ({
  username: a.username,
  name: a.name,
  change: !!a.change,
  owner: !!a.owner,
  id: a.id,
});
async function issue(res, a) {
  const value = randomBytes(32).toString("hex"),
    maxAge = 3600000;
  a.session = digest(value);
  a.expires = new Date(Date.now() + maxAge);
  await a.save();
  res.cookie(cookie, value, { ...options, maxAge });
  ok(res, info(a));
}
const dummy = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
const valid = (p) =>
  typeof p === "string" && p.trim().length >= 8 && Buffer.byteLength(p) <= 72;
const limit = () =>
  rateLimit({
    windowMs: 900000,
    limit: 8,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  });
router.post("/login", limit(), async (req, res) => {
  const { username, password } = req.body || {};
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    Buffer.byteLength(password) > 72
  )
    return bad(res, "Check your credentials.");
  const a = await Admin.findOne({
    username: username.trim().toLowerCase(),
  }).select("+passwordHash");
  if (
    !(await bcrypt.compare(password, a?.passwordHash || dummy)) ||
    !a ||
    a.blocked ||
    (secure && a.change && a.owner)
  )
    return bad(res, "Incorrect username or password.", 401);
  await issue(res, a);
});
router.use(async (req, res, next) => {
  const token = req.cookies[cookie];
  const a =
    token &&
    (await Admin.findOne({
      session: digest(token),
      expires: { $gt: new Date() },
    }).select("+passwordHash"));
  if (req.method === "GET" && req.path === "/session")
    return ok(res, a && !a.blocked ? info(a) : null);
  if (!a || a.blocked) return bad(res, "Please sign in.", 401);
  req.staff = a;
  next();
});
router.get("/me", (req, res) => ok(res, info(req.staff)));
router.post("/logout", async (req, res) => {
  await Admin.updateOne(
    { _id: req.staff.id, session: digest(req.cookies[cookie]) },
    { $unset: { session: 1, expires: 1 } },
  );
  res.clearCookie(cookie, options);
  ok(res, null);
});
router.post("/password", limit(), async (req, res) => {
  const { current, password } = req.body || {},
    a = req.staff;
  if (
    !valid(password) ||
    password === current ||
    typeof current !== "string" ||
    !(await bcrypt.compare(current, a.passwordHash))
  )
    return bad(
      res,
      "Check your current password and use a different password of 8+ characters (max 72 bytes).",
    );
  a.passwordHash = await bcrypt.hash(password, 12);
  a.change = false;
  await issue(res, a);
});
router.use((req, res, next) =>
  req.staff.change ? bad(res, "Change your password first.", 403) : next(),
);
router.post(
  "/images",
  rateLimit({
    windowMs: 60000,
    limit: 50,
    message: { error: "Please wait a minute before uploading more images." },
  }),
  express.raw({ type: "application/octet-stream", limit: "8mb" }),
  uploadImage,
);
router.get("/summary", async (req, res) => {
  const days = Number(req.query.days);
  const offset = 19800000,
    today = new Date(Date.now() + offset).toISOString().slice(0, 10);
  const low = { active: true, stock: { $gte: 0, $lte: 5 } };
  const since = [7, 30, 90, 365].includes(days)
    ? new Date(Date.parse(today) - offset - (days - 1) * 86400000)
    : new Date(0);
  const match = { payment: "Paid", paidAt: { $gte: since } };
  const [
    products,
    users,
    orders,
    pending,
    recent,
    lowCount,
    alerts,
    newUsers,
    newOrders,
    report,
  ] = await Promise.all([
    Product.countDocuments(),
    User.countDocuments(),
    Order.countDocuments(),
    Order.countDocuments({ status: "Pending" }),
    Order.find({}, "customer status currency total createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Product.countDocuments(low),
    Product.find(low, "name imageUrls stock")
      .sort({ stock: 1 })
      .limit(5)
      .lean(),
    User.countDocuments({ createdAt: { $gte: since } }),
    Order.countDocuments({ createdAt: { $gte: since } }),
    Order.aggregate([
      { $match: match },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: "$currency",
                amount: { $sum: "$total" },
                count: { $sum: 1 },
              },
            },
          ],
          daily: [
            {
              $group: {
                _id: {
                  day: {
                    $dateToString: {
                      format: "%Y-%m-%d",
                      date: "$paidAt",
                      timezone: "Asia/Colombo",
                    },
                  },
                  currency: "$currency",
                },
                amount: { $sum: "$total" },
                count: { $sum: 1 },
              },
            },
            { $sort: { "_id.day": -1 } },
          ],
          designs: [
            { $unwind: "$lines" },
            {
              $group: {
                _id: { name: "$lines.name", currency: "$currency" },
                units: { $sum: "$lines.quantity" },
                amount: {
                  $sum: { $multiply: ["$lines.price", "$lines.quantity"] },
                },
              },
            },
            { $sort: { units: -1 } },
            { $group: { _id: "$_id.currency", items: { $push: "$$ROOT" } } },
            { $project: { items: { $slice: ["$items", 10] } } },
            { $unwind: "$items" },
            { $replaceRoot: { newRoot: "$items" } },
          ],
        },
      },
    ]),
  ]);
  ok(res, {
    products,
    users,
    orders,
    pending,
    recent,
    today,
    lowCount,
    alerts,
    newUsers,
    newOrders,
    ...report[0],
  });
});
router.use("/:kind", (req, res, next) => {
  const k = req.params.kind;
  if (!Object.hasOwn(models, k)) return bad(res, "Unknown section.", 404);
  if (k === "admins" && !req.staff.owner)
    return bad(res, "Owner access required.", 403);
  req.model = models[k];
  next();
});
router.get("/:kind", async (req, res) => {
  const M = req.model,
    q = String(req.query.q || "")
      .trim()
      .slice(0, 80);
  const filter = q
    ? {
        $or: {
          products: ["name", "category"],
          orders: ["customer", "contact", "payment", "status"],
          admins: ["username", "name"],
          users: ["name", "email", "username", "role"],
          inquiries: ["name", "email"],
        }[req.params.kind].map((k) => ({
          [k]: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
        })),
      }
    : {};
  if (q && mongoose.isObjectIdOrHexString(q)) filter.$or.push({ _id: q });
  const page = Math.max(1, Math.min(100000, parseInt(req.query.page) || 1));
  if (M === User) {
    if (q && mongoose.isObjectIdOrHexString(q))
      filter.$or.at(-1)._id = new mongoose.Types.ObjectId(q);
    const common = { blocked: 1, name: 1, createdAt: 1, updatedAt: 1 };
    const [result] = await User.aggregate([
      {
        $project: {
          ...common,
          email: 1,
          role: { $literal: "Customer" },
          current: { $literal: false },
        },
      },
      {
        $unionWith: {
          coll: Admin.collection.name,
          pipeline: [
            {
              $project: {
                ...common,
                username: 1,
                owner: 1,
                role: { $literal: "Admin" },
                current: { $eq: ["$_id", req.staff._id] },
              },
            },
          ],
        },
      },
      { $match: filter },
      {
        $facet: {
          rows: [
            { $sort: { current: -1, role: 1, createdAt: -1, _id: -1 } },
            { $skip: (page - 1) * 15 },
            { $limit: 15 },
          ],
          counts: [{ $count: "total" }],
        },
      },
    ]);
    return ok(res, { rows: result.rows, total: result.counts[0]?.total ?? 0 });
  }
  const [rows, total] = await Promise.all([
    M.find(filter)
      .select(M === Product ? "+stock" : "")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * 15)
      .limit(15)
      .lean(),
    M.countDocuments(filter),
  ]);
  ok(res, { rows, total });
});
router.post("/:kind/:action", async (req, res) => {
  const { kind, action } = req.params,
    M = req.model,
    b = req.body || {};
  if (
    !["create", "edit", "delete", "block", "unblock"].includes(action) ||
    kind === "inquiries"
  )
    return bad(res, "Action unavailable.");
  const fresh = action === "create";
  if (!fresh && !mongoose.isObjectIdOrHexString(b._id))
    return bad(res, "Invalid record.");
  const doc = fresh
    ? new M()
    : await M.findById(b._id).select(M === Product ? "+stock" : "");
  if (!doc) return bad(res, "Record no longer exists.", 404);
  if (doc.owner) return bad(res, "Owner account is protected.", 403);
  if (!fresh && doc.updatedAt?.toISOString() !== b.updatedAt)
    return bad(res, "Record changed. Refresh and retry.", 409);
  if (action === "block" || action === "unblock") {
    if (M !== User && M !== Admin) return bad(res, "Invalid account.");
    const update = {
      $set: { blocked: action === "block" },
      ...(M === User
        ? { $inc: { sessionVersion: 1 } }
        : { $unset: { session: 1, expires: 1 } }),
    };
    const result = await M.updateOne(
      { _id: doc._id, updatedAt: doc.updatedAt },
      update,
    );
    return result.matchedCount
      ? ok(res, null)
      : bad(res, "Refresh and retry.", 409);
  }
  if (action === "delete") {
    const result = await M.deleteOne({
      _id: doc._id,
      updatedAt: doc.updatedAt,
    });
    return result.deletedCount
      ? ok(res, null)
      : bad(res, "Refresh and retry.", 409);
  }
  for (const f of fields[kind].split(" "))
    if (Object.hasOwn(b, f)) doc.set(f, b[f] === "" ? undefined : b[f]);
  if (M === User || M === Admin) {
    if (fresh || b.password) {
      if (!valid(b.password))
        return bad(res, "Use 8+ characters (max 72 bytes).");
      doc.passwordHash = await bcrypt.hash(b.password, 12);
      if (M === User && !fresh)
        doc.sessionVersion = (doc.sessionVersion || 0) + 1;
      if (M === Admin) {
        doc.change = true;
        doc.set("session", null);
        doc.expires = undefined;
      }
    }
    await M.createIndexes();
  }
  if (M === Product) {
    if (doc.discountedPrice != null && !(doc.discountedPrice < doc.price))
      return bad(res, "Discounted price must be below the original.");
    if (doc.imageUrls.length > 12) return bad(res, "Choose at most 12 images.");
    if (doc.active && !doc.imageUrls.length)
      return bad(res, "Add a public product image first.");
  }
  if (M === Order) {
    if (
      !doc.lines?.length ||
      doc.lines.some(
        (l) =>
          !l ||
          !Number.isFinite(l.price) ||
          !Number.isInteger(l.quantity) ||
          Math.abs(Math.round(l.price * 100) - l.price * 100) > 0.00001,
      )
    )
      return bad(res, "Include at least one item.");
    if (doc.payment === "Paid" && doc.status === "Cancelled")
      return bad(res, "Resolve payment before cancelling.");
    doc.total =
      (doc.delivery || 0) +
      doc.lines.reduce(
        (sum, l) => sum + Math.round(l.price * 100) * l.quantity,
        0,
      ) /
        100;
    doc.paidAt = doc.payment === "Paid" ? doc.paidAt || new Date() : undefined;
  }
  if (!fresh) doc.$where = { updatedAt: doc.updatedAt };
  await doc.save();
  ok(res, { id: doc.id });
});
router.use((e, _req, res, next) => {
  if (e.code === 11000)
    return bad(res, "That email or username already exists.", 409);
  if (e instanceof mongoose.Error.ValidationError)
    return bad(res, "Check these fields: " + Object.keys(e.errors).join(", "));
  if (
    e instanceof mongoose.Error.VersionError ||
    e instanceof mongoose.Error.DocumentNotFoundError
  )
    return bad(res, "Record changed. Please refresh.", 409);
  next(e);
});
