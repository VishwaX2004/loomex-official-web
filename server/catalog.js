import { productImage } from "../app/productImages.js";
import { connect, Product } from "./db.js";
import mongoose from "mongoose";
const titles = [
  "After Dusk",
  "Azure Phantom",
  "Black Kitsune Mask",
  "Crimson Bloom",
  "Crimson Lily",
  "Golden Silence",
  "High Tide",
  "Black Sakura",
  "Koi Current",
  "Midnight Blade",
];
if (process.env.NODE_ENV !== "development" || process.argv[2] !== "--import")
  throw Error("Explicit development import required");
try {
  await connect();
  for (const id of [3, 5, 1, 0, 2, 4, 9, 8, 7, 6]) {
    const name = titles[id] + " Tee";
    if (await Product.exists({ name })) continue;
    await Product.create({
      name,
      category: "Graphic tees",
      preview: true,
      active: true,
      imageUrls: [productImage(titles[id])],
    });
  }
  console.log(
    "Matching designs:",
    await Product.countDocuments({
      name: { $in: titles.map((t) => t + " Tee") },
    }),
  );
} catch (e) {
  console.error(e.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
