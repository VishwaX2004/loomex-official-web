import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { Product, User, nextCode } from "./db.js";
import { Order } from "./admin.js";
const router = express.Router(),
  delivery = 450;
export default router;
let indexes;
const reject = (message) => {
  throw Object.assign(new Error(message), { checkout: true });
};
async function quote(cart, session = null) {
  const entries = Object.entries(cart || {});
  if (!entries.length || entries.length > 100)
    reject("Check your cart before ordering.");
  const ids = entries.map(([key]) => key.split(":")[0]);
  if (ids.some((id) => !/^[a-f0-9]{24}$/.test(id))) reject("Invalid cart.");
  const products = await Product.find({
    _id: { $in: ids },
    active: true,
    preview: { $ne: true },
    currency: "LKR",
  })
    .select("+stock")
    .session(session);
  const quantities = new Map();
  const lines = entries.map(([key, quantity]) => {
    const [id, c, s] = key.split(":");
    const p = products.find((x) => x.id === id);
    if (!p || !Number.isInteger(quantity) || quantity < 1 || quantity > 99)
      reject("An item is unavailable. Please review your cart.");
    let color, size;
    try {
      color = decodeURIComponent(c || "Default");
      size = decodeURIComponent(s || "Standard");
    } catch {
      reject("Invalid selection.");
    }
    if (
      !(p.colors.length ? p.colors : ["Default"]).includes(color) ||
      !(p.sizes.length ? p.sizes : ["Standard"]).includes(size)
    )
      reject("Please reselect the color and size for " + p.name);
    const n = (quantities.get(p) || 0) + quantity;
    if (p.stock != null && n > p.stock)
      reject("Insufficient stock for " + p.name);
    quantities.set(p, n);
    return {
      name: p.name,
      productId: p.productId,
      variant: [color, size]
        .filter((v) => !["Default", "Standard"].includes(v))
        .join(" / "),
      price: p.discountedPrice ?? p.price,
      quantity,
    };
  });
  if (session)
    for (const [p, n] of quantities)
      if (p.stock != null)
        await Product.updateOne(
          { _id: p._id },
          { $inc: { stock: -n } },
          { session },
        );
  return {
    lines,
    delivery,
    total:
      delivery +
      lines.reduce(
        (sum, l) => sum + Math.round(l.price * 100) * l.quantity,
        0,
      ) /
        100,
  };
}
router.get("/:id", async (req, res) => {
  const order = await Order.findOne(
    { buyer: req.buyer.id, orderId: req.params.id },
    "orderId lines method delivery total status payment address",
  );
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json({ data: order });
});
router.post(
  "/",
  rateLimit({
    limit: 60,
    windowMs: 60000,
    message: { error: "Please wait a minute." },
  }),
  async (req, res) => {
    const { cart, token, method, billing } = req.body || {},
      buyer = req.buyer.id;
    if (!token) {
      const summary = await quote(cart);
      const draft = await nextCode("O", 3);
      return res.json({
        data: {
          ...summary,
          billing: req.buyer.billing,
          draft,
          token: jwt.sign({ buyer, draft, summary }, process.env.JWT_SECRET, {
            expiresIn: "1h",
            audience: "checkout",
          }),
        },
      });
    }
    let claim;
    try {
      claim = jwt.verify(token, process.env.JWT_SECRET, {
        audience: "checkout",
        algorithms: ["HS256"],
      });
    } catch {
      reject("Checkout expired. Refresh to review your order.");
    }
    if (claim.buyer !== buyer || !["COD", "Bank transfer"].includes(method))
      reject("Review your payment selection.");
    const address = {};
    for (const k of ["street", "city", "postal", "phone"]) {
      const v = billing?.[k];
      if (typeof v !== "string" || !v.trim() || v.length > 180)
        reject("Complete your billing details.");
      address[k] = v.trim();
    }
    if (
      !/^\+?[\d ()-]{7,20}$/.test(address.phone) ||
      address.phone.replace(/\D/g, "").length < 7
    )
      reject("Enter a valid phone number.");
    const draft = claim.draft,
      orderId = (method === "COD" ? "OC" : "OB") + draft.slice(1);
    indexes ??= Order.createIndexes().catch((e) => {
      indexes = undefined;
      throw e;
    });
    await indexes;
    let order;
    try {
      await mongoose.connection.transaction(async (session) => {
        order = await Order.findOne({ draft, buyer }).session(session);
        if (order) return;
        const summary = await quote(cart, session);
        if (JSON.stringify(summary) !== JSON.stringify(claim.summary))
          reject("Your cart or pricing changed. Refresh to review.");
        await User.updateOne(
          { _id: buyer },
          { $set: { billing: address } },
          { session },
        );
        order = new Order({
          ...summary,
          draft,
          buyer,
          orderId,
          method,
          currency: "LKR",
          customer: req.buyer.name,
          contact: address.phone,
          address: [address.street, address.city, address.postal].join(", "),
          notes:
            method + " | " + req.buyer.email + " | Delivery LKR " + delivery,
        });
        await order.save({ session });
      });
    } catch (e) {
      if (e.code !== 11000) throw e;
      order = await Order.findOne({ draft, buyer });
      if (!order) throw e;
    }
    res.json({ data: { orderId: order.orderId } });
  },
);
router.use((e, _req, res, next) =>
  e.checkout ? res.status(400).json({ error: e.message }) : next(e),
);
