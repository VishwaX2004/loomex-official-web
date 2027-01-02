
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { isProductImage } from "../app/productImages.js";

let bucket;
async function storage() {
  if (bucket) return bucket;
  const url = process.env.SUPABASE_URL;
  if (!isProductImage(url + "/storage/v1/object/public/images/check.webp"))
    throw Error("Storage project mismatch");
  const key =
    process.env.LOOMEX_SUPABASE_SECRET_KEY ||
    readFileSync(process.env.LOOMEX_SUPABASE_SECRET_KEY_FILE, "utf8").trim();
  const { createClient } = await import("@supabase/supabase-js");
  bucket = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("images");
  return bucket;
}
export async function uploadImage(req, res) {
  let bytes;
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw Error();
    const { default: sharp } = await import("sharp");
    const image = sharp(req.body, { limitInputPixels: 32000000 });
    const meta = await image.metadata();
    if (!["png", "jpeg", "webp"].includes(meta.format) || meta.pages > 1)
      throw Error();
    bytes = await image
      .rotate()
      .resize({
        width: req.profileUser ? 320 : 2400,
        height: req.profileUser ? 320 : 2400,
        fit: req.profileUser ? "cover" : "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 94 })
      .toBuffer();
  } catch {
    return res.status(400).json({
      error: "Choose a valid still JPEG, PNG or WebP up to 32 megapixels.",
    });
  }
  try {
    const store = req.app.locals.imageStore || await storage();
    const path =
      (req.profileUser ? "avatars/" : "products/catalog/") +
      randomUUID() +
      ".webp";
    const { error } = await store.upload(path, bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw error;
    const url = store.getPublicUrl(path).data.publicUrl;
    if (!isProductImage(url) || !url.endsWith("/" + path)) throw Error("Unexpected storage URL");
    if (req.profileUser) return await req.saveAvatar(url);
    res.json({ data: url });
  } catch {
    res.status(502).json({
      error: "Supabase upload failed. Check storage access and retry.",
    });
  }
}
