import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const db = await MongoMemoryReplSet.create();
Object.assign(process.env, {
  MONGODB_URI_FILE: "",
  MONGODB_URI: db.getUri(),
  NODE_ENV: "test",
  JWT_SECRET: randomBytes(32).toString("hex"),
  APP_ORIGIN: "http://localhost:5173",
});
const { app } = await import("./app.js");
const { connect, User, Product } = await import("./db.js");
const server = app.listen(0, "127.0.0.1");
try {
  await connect();
  const request = (path, body, headers = {}) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin: process.env.APP_ORIGIN,
        "x-loomex": "1",
        "content-type": "application/json",
        ...headers,
      },
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
  const inquiry = {
    name: "Test",
    email: "test@example.org",
    message: "Design question",
  };
  assert.equal(
    (await request("contact", { ...inquiry, message: " " })).status,
    400,
  );
  assert.equal(
    (await request("contact", { ...inquiry, email: "bad" })).status,
    400,
  );
  assert.equal((await request("contact", inquiry)).status, 201);
  assert.equal(await mongoose.model("Inquiry").countDocuments(), 1);
  console.log("Contact validation and storage passed");
  const products = async () =>
    (await (await request("products/featured")).json()).data;
  assert.deepEqual(await products(), []);
  const p = { name: "Test", category: "Test", price: 10, currency: "LKR" };
  await Product.create([p, { ...p, active: true }]);
  assert.equal((await products()).length, 1);
  const email = "test@example.org",
    password = randomBytes(4).toString("hex");
  const registration = { name: "Test", email, password };
  const register = "auth/register";
  assert.equal(
    (
      await request(register, {
        ...registration,
        password: password.slice(0, 7),
      })
    ).status,
    400,
  );
  assert.equal(
    (await request(register, { ...registration, name: " " })).status,
    400,
  );
  assert.equal(
    (
      await request(register, registration, {
        origin: "https://invalid.example",
      })
    ).status,
    403,
  );
  const created = await request(register, registration);
  assert.equal(created.status, 201);
  assert.match(created.headers.get("set-cookie"), /HttpOnly.*SameSite=Strict/);
  assert.deepEqual((await created.json()).data, { name: "Test", email });
  assert.equal(
    (await request(register, { ...registration, email: email.toUpperCase() }))
      .status,
    409,
  );
  console.log("Registration and duplicate prevention passed");
  const login = "auth/login";
  assert.equal(
    (await request(login, {}, { origin: "https://invalid.example" })).status,
    403,
  );
  assert.equal((await request(login, {})).status, 400);
  assert.equal(
    (await request(login, { email, password: password + "x" })).status,
    401,
  );
  const result = await request(login, { email, password });
  assert.equal(result.status, 200);
  const token = result.headers.get("set-cookie");
  assert.match(token, /HttpOnly.*SameSite=Strict/);
  const cookie = token.split(";")[0];
  const me = (await (await request("auth/me", undefined, { cookie })).json())
    .data;
  assert.equal(me.email, email);
  assert(!me.passwordHash);
  const tee = await Product.findOne({ active: true });
  const cart = { [tee.id]: 2 },
    billing = {
      street: "Test road",
      city: "Test city",
      postal: "12345",
      phone: "0700000000",
    };
  const checkout = async (body) =>
    (await request("checkout", body, { cookie })).json();
  assert.equal((await request("checkout", { cart })).status, 401);
  for (const method of ["COD", "Bank transfer"]) {
    const { data: q } = await checkout({ cart });
    assert.equal(q.total, 470);
    if (method !== "COD") assert.equal(q.billing.street, billing.street);
    const payload = { cart, billing, method, token: q.token };
    assert.ok((await checkout({ ...payload, cart: { [tee.id]: 3 } })).error);
    const { data: placed } = await checkout(payload);
    assert.equal(
      placed.orderId,
      (method === "COD" ? "OC" : "OB") + q.draft.slice(1),
    );
    assert.equal((await checkout(payload)).data.orderId, placed.orderId);
    const receipt = (
      await (
        await request("checkout/" + placed.orderId, undefined, { cookie })
      ).json()
    ).data;
    assert.equal(receipt.total, 470);
    assert.equal(receipt.method, method);
  }
  assert.equal(await mongoose.model("Order").countDocuments(), 2);
  await mongoose.model("Order").deleteMany({ buyer: me._id });
  console.log("Checkout passed");
  assert.match(
    (await request("auth/logout", {}, { cookie })).headers.get("set-cookie"),
    /Expires=.*1970/,
  );
  assert.equal((await (await request("auth/me")).json()).data, null);
  app.locals.imageStore = {
    async upload(path, bytes) {
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      return { error: null };
    },
    getPublicUrl(path) {
      return {
        data: {
          publicUrl:
            "https://nrxysqtqnvufgrjrxyer.supabase.co/storage/v1/object/public/images/" +
            path,
        },
      };
    },
  };
  await (await import("./admin.test.js")).testAdmin(request);
  let status;
  for (let i = 0; i < 8; i++) status = (await request(login, {})).status;
  assert.equal(status, 429);
  await mongoose.disconnect();
  assert.equal((await request("products/featured")).status, 503);
  console.log(
    "Passed: empty, active filtering, CSRF, validation, rejection, login, cookie, session, logout, throttling, DB unavailable",
  );
} finally {
  server.close();
  await mongoose.disconnect();
  await db.stop();
}
