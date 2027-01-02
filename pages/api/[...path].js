export const config = { api: { bodyParser: false, externalResolver: true } };

let connecting;
async function database() {
  const { default: mongoose } = await import("mongoose");
  if (mongoose.connection.readyState === 1) return;
  const { connect } = await import("../../server/db.js");
  connecting ??= connect().finally(() => {
    connecting = undefined;
  });
  await connecting;
}

export default async function handler(req, res) {
  const path = req.url.split("?")[0].replace(/\/$/, "");
  const read = req.method === "GET" || req.method === "HEAD";
  const catalog = read && /^\/api\/products(?:\/([^/]+))?$/.exec(path);
  const sessionCookie =
    process.env.NODE_ENV === "production" ? "__Host-loomex" : "loomex";
  res.setHeader("Cache-Control", "no-store");
  let stage = "database";
  try {
    if (read && path === "/api/auth/me" && !req.cookies[sessionCookie]) {
      return res.status(200).json({ data: null });
    }
    await database();
    if (catalog) {
      stage = "catalog";
      const { readCatalog } = await import("../../server/readCatalog.js");
      const data = await readCatalog(catalog[1]);
      if (!data)
        return res.status(404).json({ error: "This design is unavailable." });
      // Cache only successful public reads. Checkout always rechecks current data.
      if (!req.query.refresh) {
        res.setHeader("Cache-Control", "public, max-age=10, must-revalidate");
        res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=30");
      }
      return res.status(200).json({ data });
    }
    stage = "application";
    const { app } = await import("../../server/app.js");
    // Let Express own query parsing and response helpers for this request.
    delete req.query;
    for (const key of ["status", "json", "send", "redirect"]) delete res[key];
    await new Promise((resolve, reject) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      app(req, res, reject);
    });
  } catch (error) {
    console.error(
      "API handler error",
      stage,
      error.name,
      error.code || error.cause?.code || "unknown",

    );
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader("Retry-After", "15");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: "Service unavailable. Please try again shortly.",
        }),
      );
    } else if (!res.writableEnded) res.end();
  }
}
