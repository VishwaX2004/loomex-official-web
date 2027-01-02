import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { isProductImage } from "../app/productImages.js";

let bucket;
function storage() {
  if (bucket) return bucket;
  const url = process.env.SUPABASE_URL;
  if (!isProductImage(url + "/storage/v1/object/public/images/check.webp"))
    throw Error("Storage project mismatch");
  const key =
    process.env.LOOMEX_SUPABASE_SECRET_KEY ||
    readFileSync(process.env.LOOMEX_SUPABASE_SECRET_KEY_FILE, "utf8").trim();
  bucket = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("images");
  return bucket;
}
export async function uploadImage(req, res) {
  let bytes;
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw Error();
    const image = sharp(req.body, { limitInputPixels: 32000000 });
    const meta = await image.metadata();
    if (!["png", "jpeg", "webp"].includes(meta.format) || meta.pages > 1)
      throw Error();
    bytes = await image
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 94 })
      .toBuffer();
  } catch {
    return res
      .status(400)
      .json({
        error: "Choose a valid still JPEG, PNG or WebP up to 32 megapixels.",
      });
  }
  try {
    const store = req.app.locals.imageStore || storage();
    const path = "products/catalog/" + randomUUID() + ".webp";
    const { error } = await store.upload(path, bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw error;
    res.json({ data: store.getPublicUrl(path).data.publicUrl });
  } catch {
    res
      .status(502)
      .json({
        error: "Supabase upload failed. Check storage access and retry.",
      });
  }
}
