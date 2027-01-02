"use client";
import Thumbnail from "../components/Thumbnail";
import { useEffect, useState, useRef } from "react";
import {
  Wallet,
  TriangleAlert,
  Store,
  LayoutDashboard,
  Shirt,
  Package,
  Users,
  ChartColumn,
  LogOut,
  RefreshCw,
  Plus,
  ArrowUpRight,
  Download,
} from "lucide-react";
import { api } from "../components/api";
import Reports from "./Reports";
import Photos from "./Photos";
import "./office.css";

const sections = {
  dashboard: LayoutDashboard,
  products: Shirt,
  orders: Package,
  users: Users,
  reports: ChartColumn,
};
const fields = {
  products:
    "name category stock price discountedPrice currency badge preview active imageUrls colors sizes fabric fit sizeGuide care description",
  users: "name email password",
  admins: "name username password",
  orders: "customer contact address status payment currency notes",
  password: "current password",
  login: "username password",
};
const arrays = ["imageUrls", "colors", "sizes"];
const choices = {
  status: ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"],
  payment: ["Unpaid", "Paid", "Refunded"],
};
const label = (k) =>
  ({
    current: "Current password",
    imageUrls: "Public Supabase image URLs",
    discountedPrice: "Sale price",
    sizeGuide: "Size guide",
    admins: "Administrators",
    contact: "Email or phone",
    stock: "Stock on hand (optional)",
    price: "Original price",
  })[k] || k[0].toUpperCase() + k.slice(1);
const defaults = {
  products: { active: true, preview: false, currency: "LKR" },
  orders: {
    currency: "LKR",
    payment: "Unpaid",
    status: "Pending",
    lines: [{ quantity: 1 }],
  },
};
const date = (d) => new Date(d).toLocaleDateString("en-GB");
const money = (n, c) =>
  c + " " + n.toLocaleString("en", { maximumFractionDigits: 2 });
const call = (path, body, signal) => api("/admin/" + path, body, signal);

function Records({ kind, rows, staff, open }) {
  const columns = {
    products: ["Product", "Price", "Inventory", "Visibility"],
    orders: ["Order", "Customer", "Total", "Payment", "Delivery"],
    users: ["Account", "Role", "Joined", "Access"],
  }[kind];
  const pill = (text, tone = "") => (
    <span className={"statusChip " + tone}>{text}</span>
  );
  return (
    <div className="ledger">
      <table aria-label={label(kind)}>
        <thead>
          <tr>
            {[...columns, "Actions"].map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const protectedRow =
              r.current || r.owner || (r.role === "Admin" && !staff.owner);
            const cells =
              kind === "products"
                ? [
                    <div className="itemCell">
                      {r.imageUrls?.[0] && (
                        <Thumbnail sizes="74px" loading="lazy" src={r.imageUrls[0]} alt="" />
                      )}
                      <div>
                        <b>{r.name}</b> <small>{r.productId}</small>
                        <p>{r.category}</p>
                      </div>
                    </div>,
                    r.preview ? (
                      "Preview"
                    ) : (
                      <>
                        <b>{money(r.discountedPrice ?? r.price, r.currency)}</b>
                        {r.discountedPrice != null && (
                          <p>
                            <s>{money(r.price, r.currency)}</s>
                          </p>
                        )}
                      </>
                    ),
                    r.stock == null
                      ? "Untracked"
                      : pill(r.stock + " units", r.stock <= 5 ? "warn" : ""),
                    pill(
                      r.active ? "Active" : "Hidden",
                      r.active ? "good" : "",
                    ),
                  ]
                : kind === "orders"
                  ? [
                      <>
                        <b>#{r._id.slice(-8).toUpperCase()}</b>
                        <p>{date(r.createdAt)}</p>
                      </>,
                      <>
                        <b>{r.customer}</b>{" "}
                        <small>
                          {r.orderId} {r.method}
                        </small>
                        <p>{r.contact}</p>
                      </>,
                      money(r.total, r.currency),
                      pill(r.payment, r.payment === "Paid" ? "good" : "warn"),
                      pill(
                        r.status,
                        r.status === "Delivered"
                          ? "good"
                          : r.status === "Cancelled"
                            ? "warn"
                            : "",
                      ),
                    ]
                  : [
                      <>
                        <b>{r.name}</b>
                        {r.current && <span className="meTag">You</span>}
                        <p>{r.email || r.username}</p>
                      </>,
                      r.owner ? "Admin (owner)" : r.role,
                      date(r.createdAt),
                      pill(
                        r.blocked ? "Blocked" : "Active",
                        r.blocked ? "warn" : "good",
                      ),
                    ];
            return (
              <tr key={r._id} data-current={r.current}>
                {cells.map((c, i) => (
                  <td key={columns[i]} data-label={columns[i]}>
                    {c}
                  </td>
                ))}
                <td data-label="Actions">
                  {protectedRow ? (
                    "Protected"
                  ) : (
                    <div className="rowActions">
                      <button onClick={() => open(r)}>Edit</button>
                      {kind === "users" && (
                        <button
                          onClick={() =>
                            open({
                              ...r,
                              access: r.blocked ? "unblock" : "block",
                            })
                          }
                        >
                          {r.blocked ? "Unblock" : "Block"}
                        </button>
                      )}
                      <button
                        className="danger"
                        onClick={() => open({ ...r, remove: true })}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function Editor({
  uploading,
  setUploading,
  kind,
  initial = {},
  submit,
  cancel,
  busy,
  error,
}) {
  const [v, set] = useState({ ...defaults[kind], ...initial });
  const change = (k, value) => set((old) => ({ ...old, [k]: value }));
  const auth = ["login", "password"].includes(kind);
  function save(e) {
    e.preventDefault();
    if (uploading || busy) return;
    const b = { ...v };
    for (const k of arrays)
      if (typeof b[k] === "string")
        b[k] = b[k]
          .split(k === "imageUrls" ? /\n/ : /,/)
          .map((x) => x.trim())
          .filter(Boolean);
    submit(b);
  }
  return (
    <form onSubmit={save}>
      <h2>
        {kind === "login"
          ? "Staff login"
          : kind === "password"
            ? "Change password"
            : (v._id ? "Edit " : "New ") + kind.slice(0, -1)}
      </h2>
      {kind === "products" && (
        <p>
          Select photos from your device. The first photo is the cover. Separate
          colors and sizes with commas. Turn off Preview to publish real prices.
          Update stock manually. Alerts start at five units.
        </p>
      )}
      {kind === "admins" && (
        <p>
          Staff can manage the store. Only the owner can manage administrators.
        </p>
      )}
      <div className={auth ? "" : "fieldGrid"}>
        {fields[kind].split(" ").map((k) => {
          if (k === "imageUrls")
            return (
              <Photos
                key={k}
                urls={v.imageUrls || []}
                onChange={(urls) => change(k, urls)}
                uploading={uploading}
                setUploading={setUploading}
                busy={busy}
              />
            );
          const check = ["active", "preview"].includes(k),
            pass = ["password", "current"].includes(k);
          const required =
            [
              "name",
              "username",
              "email",
              "category",
              "customer",
              "contact",
              "current",
            ].includes(k) ||
            (k === "password" && !v._id) ||
            (k === "currency" && !v.preview) ||
            (k === "price" && !v.preview);
          const props = {
            value: Array.isArray(v[k])
              ? v[k].join(k === "imageUrls" ? "\n" : ", ")
              : (v[k] ?? ""),
            required,
            onChange: (e) => change(k, e.target.value),
          };
          return (
            <label key={k} className={check ? "tick" : ""}>
              {k === "password" && kind === "password"
                ? "New password"
                : label(k)}
              {required ? " *" : ""}
              {check ? (
                <input
                  type="checkbox"
                  checked={!!v[k]}
                  onChange={(e) => change(k, e.target.checked)}
                />
              ) : choices[k] ? (
                <select {...props}>
                  {choices[k].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ) : [
                  "description",
                  "imageUrls",
                  "notes",
                  "address",
                  "care",
                  "sizeGuide",
                ].includes(k) ? (
                <textarea {...props} />
              ) : (
                <input
                  {...props}
                  autoComplete={
                    pass
                      ? kind === "login" || k === "current"
                        ? "current-password"
                        : "new-password"
                      : k === "username"
                        ? "username"
                        : "off"
                  }
                  type={
                    pass
                      ? "password"
                      : k === "email"
                        ? "email"
                        : k === "stock" || k.toLowerCase().includes("price")
                          ? "number"
                          : "text"
                  }
                  min="0"
                  step={k === "stock" ? 1 : "0.01"}
                  placeholder={
                    pass && kind !== "login" && k !== "current"
                      ? v._id
                        ? "Leave blank to keep"
                        : "8+ characters"
                      : ""
                  }
                />
              )}
            </label>
          );
        })}
      </div>
      {kind === "orders" && (
        <fieldset>
          <legend>Order items</legend>
          {v.lines.map((line, i) => (
            <div className="fieldGrid orderItem" key={i}>
              {["name", "variant", "quantity", "price"].map((k) => (
                <label key={k}>
                  {k === "price"
                    ? "Unit price"
                    : k === "variant"
                      ? "Size / color"
                      : label(k)}
                  <input
                    type={["quantity", "price"].includes(k) ? "number" : "text"}
                    min={k === "quantity" ? 1 : 0}
                    step={k === "price" ? "0.01" : "1"}
                    required={k !== "variant"}
                    value={line[k] ?? ""}
                    onChange={(e) =>
                      change(
                        "lines",
                        v.lines.map((l, j) =>
                          j === i ? { ...l, [k]: e.target.value } : l,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                disabled={v.lines.length === 1}
                onClick={() =>
                  change(
                    "lines",
                    v.lines.filter((_, j) => j !== i),
                  )
                }
              >
                Remove item
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => change("lines", [...v.lines, { quantity: 1 }])}
          >
            + Add item
          </button>
          <b>
            {" "}
            {money(
              v.lines.reduce((n, l) => n + l.quantity * (l.price || 0), 0),
              v.currency,
            )}
          </b>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="officeRow">
        {cancel && (
          <button type="button" disabled={busy || uploading} onClick={cancel}>
            Cancel
          </button>
        )}
        <button className="primary" disabled={busy || uploading}>
          {busy
            ? "Please wait…"
            : kind === "login"
              ? "Sign in"
              : "Save changes"}
        </button>
      </div>
    </form>
  );
}
function exportReport(days) {
  const rows = [
    ["Date (Colombo)", "Currency", "Paid orders", "Revenue"],
    ...days.map((d) => [
      d._id.day,
      d._id.currency,
      d.count,
      d.amount.toFixed(2),
    ]),
  ];
  const a = document.createElement("a");
  a.download = "loomex-sales.csv";
  a.href = URL.createObjectURL(
    new Blob([rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Summary({ data: d, days, go }) {
  const [selected, pick] = useState("");
  const currency =
    d.totals.find((t) => t._id === selected)?._id || d.totals[0]?._id || "LKR";
  const total = d.totals.find((t) => t._id === currency);
  const sales = d.daily.filter((r) => r._id.currency === currency);
  const designs = d.designs.filter((r) => r._id.currency === currency);
  const values = new Map(sales.map((r) => [r._id.day, r.amount]));
  const bars = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.parse(d.today) - (6 - i) * 86400000)
      .toISOString()
      .slice(0, 10);
    return { day, sum: values.get(day) || 0 };
  });
  const max = Math.max(1, ...bars.map((r) => r.sum));
  const cards = [
    [
      Wallet,
      "Paid revenue",
      money(total?.amount || 0, currency),
      (total?.count || 0) + " paid orders",
      "reports",
    ],
    [
      Package,
      "Orders placed",
      d.newOrders,
      d.pending + " pending overall",
      "orders",
    ],
    [
      Users,
      "New customers",
      d.newUsers,
      d.users + " customers overall",
      "users",
    ],
    [
      TriangleAlert,
      "Low stock",
      d.lowCount,
      d.products + " designs overall",
      "products",
    ],
  ];
  return (
    <>
      {d.totals.length > 1 && (
        <label>
          Currency{" "}
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => pick(e.target.value)}
          >
            {d.totals.map((t) => (
              <option key={t._id}>{t._id}</option>
            ))}
          </select>
        </label>
      )}
      <div className="metrics">
        {cards.map(([Icon, title, value, caption, target]) => (
          <button key={title} onClick={() => go(target)}>
            <ArrowUpRight size={16} />
            <i>
              <Icon size={19} />
            </i>
            {title}
            <strong>{value}</strong>
            <small>{caption}</small>
          </button>
        ))}
      </div>
      <div className="overview">
        <section>
          <h2>Revenue overview</h2>
          <p>
            Last 7 days &middot;{" "}
            {money(
              bars.reduce((n, b) => n + b.sum, 0),
              currency,
            )}{" "}
            paid
          </p>
          <div className="plot">
            {bars.map((b) => (
              <div
                key={b.day}
                tabIndex={0}
                aria-label={b.day + " " + money(b.sum, currency)}
              >
                <span>
                  {b.day.slice(5)} &middot; {money(b.sum, currency)}
                </span>
                <i style={{ height: Math.max(1, (b.sum / max) * 85) + "%" }} />
                <small>
                  {new Date(b.day).toLocaleDateString("en", {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </small>
              </div>
            ))}
          </div>
          <p>
            {total
              ? "Average paid order: " +
                money(total.amount / total.count, currency) +
                " in selected period"
              : "No paid sales in the selected period."}
          </p>
        </section>
        <section>
          <h2>Top products</h2>
          <p>
            Ranked by paid units &middot;{" "}
            {days ? "Last " + days + " days" : "All time"}
          </p>
          {designs.slice(0, 5).map((r, i) => (
            <div className="line" key={r._id.name}>
              <small>{String(i + 1).padStart(2, "0")}</small>
              <div>
                {r._id.name}
                <p>{r.units} sold</p>
              </div>
              <b>{money(r.amount, currency)}</b>
            </div>
          ))}
          {!designs.length && (
            <p className="blank">Products appear here after a paid order.</p>
          )}
        </section>
        <section>
          <div className="officeRow">
            <h2>Recent orders</h2>
            <button onClick={() => go("orders")}>View all</button>
          </div>
          {d.recent.map((r) => (
            <button
              className="line"
              key={r._id}
              onClick={() => go("orders", r._id)}
            >
              <div>
                {r.customer}
                <p>
                  {date(r.createdAt)} &middot; {r.status}
                </p>
              </div>
              <b>{money(r.total, r.currency)}</b>
            </button>
          ))}
          {!d.recent.length && (
            <button onClick={() => go("orders")}>Manage orders</button>
          )}
        </section>
        <section>
          <h2>Low stock</h2>
          <p>Active designs &middot; Five units or fewer</p>
          {d.alerts.map((r) => (
            <button
              className="line"
              key={r._id}
              onClick={() => go("products", r._id)}
            >
              <img width="44" src={r.imageUrls[0]} alt="" />
              <div>{r.name}</div>
              <b>{r.stock} left</b>
            </button>
          ))}
          {!d.alerts.length && (
            <p className="blank">
              No alerts. Set stock counts in Products to track designs.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
export default function Office() {
  const [staff, sign] = useState(),
    [view, setView] = useState("dashboard"),
    [draft, edit] = useState(null),
    [error, fail] = useState(""),
    [uploading, setUploading] = useState(false),
    [busy, lock] = useState(false),
    [data, set] = useState(null),
    [q, search] = useState(""),
    [page, paginate] = useState(1),
    [days, period] = useState(7),
    [tick, refresh] = useState(0);
  const dialog = useRef(null);
  const k = staff?.change ? "password" : view,
    summary = ["dashboard", "reports"].includes(k);
  const editorKind = k === "users" && draft?.role === "Admin" ? "admins" : k;
  function go(next, query = "") {
    if (location.hash !== "#" + next) history.pushState(null, "", "#" + next);
    setView(next);
    refresh((n) => n + 1);
    search(query);
    paginate(1);
    set(null);
    edit(null);
    fail("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    call("session")
      .then(sign)
      .catch((e) => {
        sign(null);
        if (e.message !== "Please sign in.") fail(e.message);
      });
  }, []);
  useEffect(() => {
    if (!staff || staff.change) return;
    function sync() {
      const id = location.hash.slice(1) || "dashboard";
      go(Object.hasOwn(sections, id) ? id : "dashboard");
    }
    if (location.hash) sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [staff]);
  useEffect(() => {
    if (draft && !dialog.current.open) dialog.current.showModal();
  }, [draft]);
  useEffect(() => {
    if (!staff || k === "password") return;
    const ctrl = new AbortController();
    set(null);
    const timer = setTimeout(
      () =>
        call(
          summary
            ? "summary?days=" + days
            : k + "?page=" + page + "&q=" + encodeURIComponent(q),
          null,
          ctrl.signal,
        )
          .then((result) => {
            if (!ctrl.signal.aborted) set(result);
          })
          .catch((e) => {
            if (!ctrl.signal.aborted) {
              fail(e.message);
              if (e.message === "Please sign in.") sign(null);
            }
          }),
      q ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [staff, k, q, page, days, tick, summary]);
  async function act(path, body) {
    lock(true);
    fail("");
    try {
      const result = await call(path, body);
      if (["login", "logout", "password"].includes(path)) {
        sign(result);
        go("dashboard");
      } else {
        edit(null);
        if (window.BroadcastChannel && path.startsWith("products/")) {
          const channel = new BroadcastChannel("loomex-catalog");
          channel.postMessage("refresh");
          channel.close();
        }
        if (path.endsWith("create")) {
          search("");
          paginate(1);
        }
        if (path.endsWith("delete") && data?.rows?.length === 1)
          paginate(Math.max(1, page - 1));
        refresh((n) => n + 1);
      }
    } catch (e) {
      fail(e.message);
      if (e.message === "Please sign in.") {
        edit(null);
        sign(null);
      }
    } finally {
      lock(false);
    }
  }
  if (!staff)
    return (
      <main className="office gate">
        <section>
          <img src="/brand.webp" width="76" alt="Loomex Apparel" />
          {staff === undefined ? (
            "Checking session…"
          ) : (
            <Editor
              kind="login"
              submit={(v) => act("login", v)}
              busy={busy}
              error={error}
            />
          )}
          <a href="/">Return to store</a>
        </section>
      </main>
    );
  return (
    <main className="office">
      <aside>
        <a href="/" title="Open store">
          <img src="/brand.webp" width="46" alt="Loomex Apparel" />
          <span>
            LOOMEX
            <br />
            <small>ADMIN CONSOLE</small>
          </span>
        </a>
        <span className="railLabel">WORKSPACE</span>
        <nav aria-label="Admin workspace">
          {Object.entries(sections)

            .map(([id, Icon]) => {
              const locked = staff.change;
              return (
                <a
                  key={id}
                  href={locked || busy ? undefined : "#" + id}
                  aria-disabled={locked || busy}
                  title={
                    locked
                      ? "Change your temporary password to unlock " + label(id)
                      : label(id)
                  }
                  aria-current={id === k ? "page" : undefined}
                  onClick={(e) => {
                    if (
                      locked ||
                      busy ||
                      e.ctrlKey ||
                      e.metaKey ||
                      e.shiftKey ||
                      e.altKey
                    )
                      return;
                    e.preventDefault();
                    go(id);
                  }}
                >
                  <Icon size={19} />
                  <span>{label(id)}</span>
                </a>
              );
            })}
        </nav>
        <a className="storeExit" href="/" title="Storefront">
          <Store size={19} />
          <span>Storefront</span>
        </a>
        <span className="identity">
          {staff.name}
          <br />
          <small>{staff.owner ? "OWNER" : "STAFF"}</small>
        </span>
        <button
          disabled={busy}
          aria-label="Sign out"
          title="Sign out"
          onClick={() => act("logout", {})}
        >
          <LogOut size={19} />
          <span>Sign out</span>
        </button>
      </aside>
      <div className="desk" key={k}>
        <small>LOOMEX APPAREL / {staff.username}</small>
        <div className="officeRow">
          <h1>{label(k)}</h1>
          {summary && (
            <>
              <select
                aria-label="Sales period"
                value={days}
                onChange={(e) => {
                  fail("");
                  period(Number(e.target.value));
                }}
              >
                {[7, 30, 90, 365, 0].map((n) => (
                  <option key={n} value={n}>
                    {n ? "Last " + n + " days" : "All time"}
                  </option>
                ))}
              </select>
              {k === "dashboard" && (
                <>
                  <button
                    disabled={!data?.daily?.length}
                    onClick={() => exportReport(data.daily)}
                  >
                    <Download size={16} />
                    Export CSV
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      go("products");
                      edit({});
                    }}
                  >
                    <Plus size={16} />
                    Add product
                  </button>
                </>
              )}
            </>
          )}
          {k !== "password" && (
            <button
              aria-label="Refresh"
              onClick={() => {
                fail("");
                refresh((n) => n + 1);
              }}
            >
              <RefreshCw size={17} />
            </button>
          )}
          {k === "users" && staff.owner && (
            <button
              onClick={() => {
                fail("");
                edit({ role: "Admin" });
              }}
            >
              Add admin
            </button>
          )}
          {!summary && k !== "password" && k !== "inquiries" && (
            <button
              className="primary"
              onClick={() => {
                fail("");
                edit({});
              }}
            >
              <Plus size={16} /> Add{" "}
              {k === "users" ? "customer" : k.slice(0, -1)}
            </button>
          )}
        </div>
        {k === "password" ? (
          <section>
            {staff.change && (
              <p>Replace your temporary password to access the dashboard.</p>
            )}
            <Editor
              kind="password"
              submit={(v) => act("password", v)}
              error={error}
              busy={busy}
            />
          </section>
        ) : (
          <>
            {k === "dashboard" && (
              <div className="quickLinks">
                {["products", "orders", "users", "reports"].map((id) => (
                  <button key={id} onClick={() => go(id)}>
                    {label(id)}
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              </div>
            )}
            {!summary && (
              <input
                type="search"
                placeholder={
                  k === "users"
                    ? "Search name, email, username or role"
                    : "Search " + k
                }
                aria-label={"Search " + k}
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  paginate(1);
                  fail("");
                }}
              />
            )}
            {error && !draft && <p role="alert">{error}</p>}
            {!data ? (
              !error && (
                <section className="shimmer" role="status">
                  Loading {k}…
                </section>
              )
            ) : k === "reports" ? (
              <Reports data={data} days={days} />
            ) : summary ? (
              <Summary
                data={data}
                days={days}

                go={go}
              />
            ) : (
              <section>
                <Records
                  kind={k}
                  rows={data.rows}
                  staff={staff}
                  open={(r) => {
                    fail("");
                    edit(r);
                  }}
                />
                {!data.rows.length && <p>No matching records.</p>}
                <div className="officeRow">
                  <small>
                    {data.total} records · Page {page}
                  </small>
                  <button
                    disabled={page === 1}
                    onClick={() => paginate(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    disabled={page * 15 >= data.total}
                    onClick={() => paginate(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
      {draft && (
        <dialog
          ref={dialog}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy && !uploading) {
              edit(null);
              fail("");
            }
          }}
        >
          {draft.remove || draft.access ? (
            <>
              <h2>
                {draft.access ? label(draft.access) : "Delete"}{" "}
                {draft.customer || draft.name}?
              </h2>
              <p>
                {draft.access
                  ? draft.blocked
                    ? "Allow this account to sign in again."
                    : "End current sessions and prevent sign-in until unblocked."
                  : "This permanently removes this record and cannot be undone."}
              </p>
              {error && <p role="alert">{error}</p>}
              <div className="officeRow">
                <button
                  disabled={busy}
                  onClick={() => {
                    edit(null);
                    fail("");
                  }}
                >
                  Cancel
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() =>
                    act(editorKind + "/" + (draft.access || "delete"), draft)
                  }
                >
                  {draft.access
                    ? label(draft.access) + " account"
                    : "Delete permanently"}
                </button>
              </div>
            </>
          ) : (
            <Editor
              kind={editorKind}
              uploading={uploading}
              setUploading={setUploading}
              initial={draft}
              submit={(v) => act(editorKind + (v._id ? "/edit" : "/create"), v)}
              busy={busy}
              error={error}
              cancel={() => {
                edit(null);
                fail("");
              }}
            />
          )}
        </dialog>
      )}
    </main>
  );
}
