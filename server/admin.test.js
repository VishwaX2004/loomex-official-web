import sharp from "sharp";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { Admin } from "./admin.js";
export async function testAdmin(request) {
  const temp = randomBytes(16).toString("hex"),
    password = randomBytes(4).toString("hex");
  await Admin.createIndexes();
  await Admin.create({
    username: "owner",
    name: "Owner",
    passwordHash: await bcrypt.hash(temp, 12),
    owner: true,
    change: true,
  });
  let cookie = "";
  async function run(path, body, status = 200) {
    const res = await request("admin/" + path, body, { cookie });
    const data = await res.json();
    assert.equal(res.status, status, path + " " + (data.error || ""));
    if (res.headers.get("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return data.data;
  }
  assert.equal(await run("session"), null);
  await run("me", undefined, 401);
  await run("summary", undefined, 401);
  await run("login", { username: "owner", password: temp });
  assert.equal((await run("session")).username, "owner");
  await run("summary", undefined, 403);
  await run("password", { current: temp, password });
  const upload = (body, session = cookie) =>
    request("admin/images", body, {
      "content-type": "application/octet-stream",
      cookie: session,
    });
  const photo = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "navy" },
  })
    .png()
    .toBuffer();
  assert.equal((await upload(photo, "")).status, 401);
  assert.equal((await upload(Buffer.from("bad"))).status, 400);
  const photos = await Promise.all(
    [photo, photo].map(
      async (bytes) => (await (await upload(bytes)).json()).data,
    ),
  );
  assert.equal(new Set(photos).size, 2);
  const homepage = async () =>
    (await (await request("products/featured")).json()).data;
  const owner = (await run("admins")).rows[0];
  await run("admins/block", owner, 403);
  assert(!owner.passwordHash && !owner.session);
  await run("admins/delete", owner, 403);
  for (const [kind, input, patch] of [
    [
      "products",
      {
        name: "Design",
        category: "Tee",
        active: true,
        imageUrls: photos,
        price: 100,
        currency: "LKR",
        discountedPrice: 80,
      },
      { price: 120, stock: 3 },
    ],
    [
      "users",
      { name: "Customer", email: "demo@example.com", password },
      { name: "Customer Two" },
    ],
    [
      "orders",
      {
        customer: "Customer",
        contact: "demo@example.com",
        currency: "LKR",
        payment: "Paid",
        lines: [{ name: "Design", price: 80, quantity: 2 }],
      },
      { status: "Delivered" },
    ],
    [
      "admins",
      { username: "manager", password, name: "Manager" },
      { name: "Manager Two" },
    ],
  ]) {
    const { id } = await run(kind + "/create", input);
    const get = async () => (await run(kind)).rows.find((r) => r._id === id);
    const record = await get();
    assert(record && !record.passwordHash);
    await run(kind + "/edit", { ...record, ...patch });
    const changed = await get();
    for (const k of Object.keys(patch)) assert.equal(changed[k], patch[k]);
    if (kind === "products") {
      const published = (await homepage()).find((p) => p._id === id);
      assert.deepEqual(published.imageUrls, photos);
      assert.equal(published.price, 120);
      assert(!("stock" in published));
      const stats = await run("summary?days=7");
      assert.equal(stats.alerts.find((a) => a._id === id).stock, 3);
      assert(stats.lowCount > 0);
      await run("products/edit", { ...changed, stock: -1 }, 400);
    }
    if (kind === "orders") {
      const report = await run("summary?days=30");
      assert.equal(report.newOrders, 1);
      assert.equal(report.totals[0].amount, 160);
      assert.equal(report.daily[0].amount, 160);
      assert.equal(report.designs[0].units, 2);
    }
    if (kind === "users") {
      const login = () =>
        request("auth/login", { email: changed.email, password });
      const session = (await login()).headers.get("set-cookie").split(";")[0];
      const me = async () =>
        (
          await (
            await request("auth/me", undefined, { cookie: session })
          ).json()
        ).data;
      assert(await me());
      await run("users/block", changed);
      assert.equal(await me(), null);
      assert.equal((await login()).status, 401);
      await run("users/unblock", await get());
      assert.equal(await me(), null);
      assert.equal((await login()).status, 200);
    }
    if (kind === "admins") {
      const saved = cookie;
      await run("login", { username: "manager", password });
      await run("password", { current: password, password: temp });
      await run("admins", undefined, 403);
      const directory = await run("users");
      assert.equal(directory.rows[0].username, "manager");
      assert.equal(directory.rows.filter((r) => r.current).length, 1);
      assert(directory.rows.some((r) => r.owner && r.role === "Admin"));
      assert(directory.rows.some((r) => r.role === "Customer"));
      assert(
        directory.rows.every(
          (r) => !r.session && !r.passwordHash && !r.expires,
        ),
      );
      assert.equal((await run("users?q=manager")).rows[0].current, true);
      assert.equal((await run("users?q=Admin")).total, 2);
      await run("admins/delete", owner, 403);
      const managerCookie = cookie;
      cookie = saved;
      await run("admins/block", await get());
      cookie = managerCookie;
      await run("me", undefined, 401);
      await run("login", { username: "manager", password: temp }, 401);
      cookie = saved;
      await run("admins/unblock", await get());
      await run("login", { username: "manager", password: temp });
      cookie = saved;
    }
    await run(kind + "/delete", await get());
    assert.equal(await get(), undefined);
    if (kind === "products")
      assert(!(await homepage()).some((p) => p._id === id));
    console.log(kind + " CRUD passed");
  }
  const old = cookie;
  await run("logout", {});
  cookie = old;
  await run("me", undefined, 401);
}
