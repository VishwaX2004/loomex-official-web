import { app } from "./app.js";
import { connect } from "./db.js";
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_BUCKET)
  console.log(
    "Using local logo. Set SUPABASE_URL and SUPABASE_BUCKET for Storage.",
  );
app.listen(Number(process.env.API_PORT || 5000), "127.0.0.1", () =>
  console.log("API listening on " + (process.env.API_PORT || 5000)),
);
async function start() {
  try {
    await connect();
    console.log("MongoDB connected");
  } catch {
    console.warn("Check MONGODB_URI. Retrying in 10 seconds.");
    setTimeout(start, 10000);
  }
}
start();
