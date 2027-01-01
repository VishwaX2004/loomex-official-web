const root =
  "https://nrxysqtqnvufgrjrxyer.supabase.co/storage/v1/object/public/images/";
const folder = root + "products/loomex/";
export function productImage(title) {
  return folder + title.toLowerCase().replaceAll(" ", "-") + "-1536.webp";
}
export function isProductImage(src) {
  if (typeof src !== "string" || !src.startsWith(root)) return false;
  try {
    return new URL(src).href.startsWith(root);
  } catch {
    return false;
  }
}
export function responsiveSet(src) {
  if (src.startsWith(folder) && src.endsWith("-1536.webp"))
    return (
      src.replace(/-1536\.webp$/, "-768.webp") + " 768w, " + src + " 1536w"
    );
}
