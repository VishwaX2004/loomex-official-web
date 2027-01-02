export const config = { api: { bodyParser: false, externalResolver: true } };

let connecting;
async function database() {
  const { default: mongoose } = await import("mongoose");
  if (mongoose.connection.readyState === 1) return;
  const { connect } = await import("../../server/db.js");
  connecting ??= connect().finally(() => { connecting = undefined; });
  await connecting;
}

export default async function handler(req, res) {
  try {
    const { app } = await import("../../server/app.js");
    await database();
    // Let Express own query parsing and response helpers for this request.
    delete req.query;
    for (const key of ["status", "json", "send", "redirect"]) delete res[key];
    await new Promise((resolve, reject) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      app(req, res, reject);
    });
  } catch (error) {
    console.error("API startup failed", error.name, error.code || "configuration or database");
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Service unavailable. Please try again shortly." }));
    } else if (!res.writableEnded) res.end();
  }
}
