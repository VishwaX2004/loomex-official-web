import mongoose from "mongoose";
import { Product } from "./db.js";

export function readCatalog(id) {
  if (id && id !== "featured") {
    if (!mongoose.isObjectIdOrHexString(id)) return null;
    return Product.findOne({ _id: id, active: true }).select("-__v").lean();
  }
  const query = Product.find({ active: true })
    .sort({ createdAt: -1 })
    .select("-__v")
    .lean();
  return id === "featured" ? query.limit(12) : query;
}
