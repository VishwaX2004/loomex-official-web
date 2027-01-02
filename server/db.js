import { isProductImage } from "../app/productImages.js";
import { readFileSync } from "node:fs";
import dotenv from "dotenv";

import mongoose from "mongoose";
import validator from "validator";
if (!process.env.NEXT_RUNTIME) dotenv.config({ quiet: true });
mongoose.set("bufferCommands", false);
export const connect = () =>
  mongoose.connect(
    process.env.MONGODB_URI_FILE
      ? readFileSync(process.env.MONGODB_URI_FILE, "utf8").trim()
      : process.env.MONGODB_URI,
    {
      ...(process.env.MONGODB_URI_FILE ? { dbName: "loomex" } : {}),
      serverSelectionTimeoutMS: 3500,
    },
  );
const label = { type: String, trim: true, required: true, maxLength: 180 };
export const User = mongoose.models.User || mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: label,
      avatar: String,
      billing: { street: String, city: String, postal: String, phone: String },
      email: {
        ...label,
        lowercase: true,
        unique: true,
        validate: (v) => validator.isEmail(v),
      },
      blocked: { type: Boolean, default: false },
      sessionVersion: { type: Number, default: 0 },
      passwordHash: { type: String, required: true, select: false },
    },
    { timestamps: true },
  ),
);
const schema = new mongoose.Schema(
  {
    name: label,
    description: { type: String, maxLength: 4000 },
    productId: { type: String, unique: true, sparse: true },
    category: label,
    preview: { type: Boolean, default: false },
    price: {
      type: Number,
      min: 0,
      required: function () {
        return !this.preview;
      },
      validate: Number.isFinite,
    },
    discountedPrice: {
      type: Number,
      min: 0,
      validate: function (v) {
        return v == null || (Number.isFinite(v) && v < this.price);
      },
    },
    currency: {
      type: String,
      uppercase: true,
      required: function () {
        return !this.preview;
      },
      match: /^[A-Z]{3}$/,
    },
    imageUrls: [
      {
        type: String,
        validate: isProductImage,
      },
    ],
    colors: [{ type: String, trim: true, maxLength: 30 }],
    sizes: [{ type: String, trim: true, maxLength: 12 }],
    fabric: String,
    fit: String,
    care: String,
    sizeGuide: String,
    badge: { type: String, maxLength: 30 },
    stock: {
      type: Number,
      min: 0,
      validate: Number.isSafeInteger,
      select: false,
    },
    active: { type: Boolean, default: false },
  },
  { timestamps: true },
);
schema.index({ active: 1, createdAt: -1 });
const Counter = mongoose.models.Counter || mongoose.model(
  "Counter",
  new mongoose.Schema({ _id: String, value: Number }),
);
export async function nextCode(prefix, length) {
  const row = await Counter.findOneAndUpdate(
    { _id: prefix },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return prefix + String(row.value).padStart(length, "0");
}
schema.pre("save", async function () {
  if (!this.productId) this.productId = await nextCode("L", 4);
});
export const Product = mongoose.models.Product || mongoose.model("Product", schema);
export const Inquiry = mongoose.models.Inquiry || mongoose.model(
  "Inquiry",
  new mongoose.Schema(
    {
      name: { ...label, maxLength: 100 },
      email: {
        ...label,
        maxLength: 254,
        validate: (v) => validator.isEmail(v),
      },
      message: { ...label, maxLength: 1500 },
    },
    { timestamps: true },
  ),
);
