"use client";
import { createContext, useContext, useEffect, useState } from "react";
import PageBanner from "./PageBanner";
import Link from "next/link";
import { ShoppingBag, Minus, Plus, Trash2, Shirt, Check } from "lucide-react";
import { api } from "./api";
import Thumbnail from "./Thumbnail";
import { isProductImage } from "../productImages";
const Cart = createContext(null);
const key = "loomex.cart.v1";
export const useCart = () => useContext(Cart);
function validKey(id) {
  try {
    decodeURIComponent(id);
    return true;
  } catch {
    return false;
  }
}
export function CartProvider({ children }) {
  const [items, set] = useState(null),
    [warning, warn] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const data = JSON.parse(localStorage.getItem(key) || "{}");
        set(
          Object.fromEntries(
            Object.entries(data).filter(
              ([id, n]) =>
                /^[a-f0-9]{24}(:[^:]{1,400}:[^:]{1,200})?$/i.test(id) &&
                validKey(id) &&
                Number.isInteger(n) &&
                n > 0 &&
                n <= 99,
            ),
          ),
        );
      } catch {
        warn(true);
        set({});
      }
    }
    read();
    const sync = (e) => {
      if (e.key === key || !e.key) read();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(id, n) {
    const next = { ...items };
    if (!id) setAndSave({});
    else {
      if (n > 0) next[id] = Math.min(n, 99);
      else delete next[id];
      setAndSave(next);
    }
  }
  function resize(id, size) {
    const [product, color = "Default"] = id.split(":");
    const target = [product, color, encodeURIComponent(size)].join(":");
    if (target === id) return;
    const next = { ...items };
    next[target] = (next[target] || 0) + next[id];
    if (next[target] > 99) return;
    delete next[id];
    setAndSave(next);
  }
  function setAndSave(next) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  const count = Object.values(items || {}).reduce((a, b) => a + b, 0);
  return (
    <Cart.Provider value={{ items, count, update, resize }}>
      {children}
      {warning && (
        <p role="alert" className="fixed bottom-0 bg-white p-3">
          Cart storage is unavailable. Changes may not persist.
        </p>
      )}
    </Cart.Provider>
  );
}
function pricing(p) {
  if (p.preview)
    return process.env.NODE_ENV === "development"
      ? { base: 3500, now: 2800, currency: "LKR", demo: true }
      : null;
  if (
    !Number.isFinite(p.price) ||
    p.price < 0 ||
    !/^[A-Z]{3}$/.test(p.currency)
  )
    return null;
  return {
    base: p.price,
    now:
      p.discountedPrice >= 0 &&
      Number.isFinite(p.discountedPrice) &&
      p.discountedPrice < p.price
        ? p.discountedPrice
        : p.price,
    currency: p.currency,
  };
}
const money = (n, currency) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(n);
function Prices({ price }) {
  if (!price) return <span>Price pending</span>;
  const { base, now, currency, demo } = price;
  return (
    <div className="prices">
      <strong>{money(now, currency)}</strong>
      {base > now && <del>{money(base, currency)}</del>}
      {demo && <small>Demo prices</small>}
    </div>
  );
}
export function Buy({ p, detail = false }) {
  const [size, choose] = useState(""),
    [picked, pick] = useState(""),
    [prompt, ask] = useState(false);
  const colors = p.colors?.length
    ? p.colors
    : p.preview
      ? [
          /^(High Tide|Crimson Lily|Crimson Bloom|Koi Current)/i.test(p.name)
            ? "White"
            : "Black",
        ]
      : [];
  const sizes = p.sizes?.length
    ? p.sizes
    : p.preview
      ? ["S", "M", "L", "XL", "XXL"]
      : [];
  const color = picked || colors[0] || "";
  const line =
    color || size
      ? [
          p._id,
          encodeURIComponent(color || "Default"),
          encodeURIComponent(size || "Standard"),
        ].join(":")
      : p._id;

  const { items, update } = useCart(),
    n = items?.[line] || 0,
    price = pricing(p);
  const [added, flash] = useState(false);
  useEffect(() => {
    if (added) {
      const t = setTimeout(() => flash(false), 1400);
      return () => clearTimeout(t);
    }
  }, [added]);
  return (
    <div className="buy">
      <Prices price={price} />
      {detail && (
        <div className="variants">
          {colors.length > 0 && (
            <fieldset>
              <legend>Color</legend>
              {colors.map((c) => (
                <button
                  key={c}
                  aria-pressed={color === c}
                  onClick={() => {
                    pick(c);
                    flash(false);
                  }}
                >
                  <i style={{ backgroundColor: c }} />
                  {c}
                </button>
              ))}
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset>
              <legend>
                Size{" "}
                {p.preview && !p.sizes?.length && (
                  <small> · Preview only</small>
                )}
              </legend>
              {sizes.map((v) => (
                <button
                  key={v}
                  aria-pressed={size === v}
                  onClick={() => {
                    choose(v);
                    flash(false);
                  }}
                >
                  {v}
                </button>
              ))}
            </fieldset>
          )}
          {prompt && !size && sizes.length > 0 && (
            <p role="status">Choose a size to continue.</p>
          )}
        </div>
      )}
      {!detail && sizes.length > 0 ? (
        <Link
          className="btn"
          href={"/product/" + p._id}
          aria-label={"Choose size for " + p.name}
        >
          <ShoppingBag size={17} />
          Choose size
        </Link>
      ) : (
        <button
          className="btn"
          disabled={!items || !price || n >= 99}
          onClick={() => {
            if (sizes.length && !size) {
              ask(true);
              return;
            }
            update(line, n + 1);
            flash(true);
          }}
          aria-label={"Add " + p.name + " to cart"}
        >
          {added ? <Check size={17} /> : <ShoppingBag size={17} />}
          <span aria-live="polite">
            {!price
              ? "Coming soon"
              : n >= 99
                ? "Limit reached"
                : added
                  ? "Added"
                  : "Add to cart"}
          </span>
        </button>
      )}
      {n > 0 && <Link href="/cart">View cart</Link>}
    </div>
  );
}
export function CartPage() {
  const { items, count, update, resize } = useCart();
  const hasItems = count > 0;
  const [products, load] = useState(null),
    [error, fail] = useState(false),
    [tick, retry] = useState(0);
  useEffect(() => {
    if (!hasItems) return;
    fail(false);
    const ctrl = new AbortController();
    api("/products", null, ctrl.signal)
      .then(load)
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [tick, hasItems]);
  const totals = new Map();
  const rows = Object.entries(items || {}).map(([id, n]) => {
    const [productId, color, size] = id.split(":");
    const p = products?.find((x) => x._id === productId);
    const validColor = (p?.colors?.length ? p.colors : ["Default"]).includes(decodeURIComponent(color || "Default"));
    const validSize = p?.sizes?.length || !size || size === "Standard";
    const price = p && !p.preview && p.currency === "LKR" && validColor && validSize && pricing(p);
    if (price) {
      const group = price.currency + (price.demo ? " demo" : "");
      const total = totals.get(group) || {
        base: 0,
        now: 0,
        currency: price.currency,
        demo: price.demo,
      };
      total.base += price.base * n;
      total.now += price.now * n;
      totals.set(group, total);
    }
    return { id, n, p, price };
  });
  return (
    <main className="wrap blockspace basket">
      <PageBanner design="High Tide" label={items ? count + (count === 1 ? " ITEM" : " ITEMS") : "BAG"}>Your cart</PageBanner>
      {!items ? (
        <p>Loading cart…</p>
      ) : !count ? (
        <div className="empty">
          <ShoppingBag />
          <h2>Your cart is empty</h2>
          <Link className="btn" href="/shop">
            Explore the shop
          </Link>
        </div>
      ) : error ? (
        <div role="alert">
          Could not load products.{" "}
          <button
            className="under"
            onClick={() => {
              fail(false);
              retry(tick + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : !products ? (
        <p>Loading designs…</p>
      ) : (
        <div className="cartGrid">
          <div>
            {rows.map(({ id, n, p, price }) => {
              const src = p?.imageUrls?.[0],
                name = p?.name || "Unavailable design";
              return (
                <article key={id} className="cartLine">
                  {isProductImage(src) ? (
                    <Link href={"/product/" + p._id}>
                      <Thumbnail alt={name}
                        src={src}
                        loading="lazy"
                        sizes="160px"
                      />
                    </Link>
                  ) : (
                    <Shirt />
                  )}
                  <div>
                    <h3>
                      {p ? (
                        <Link href={"/product/" + p._id}>{name}</Link>
                      ) : (
                        name
                      )}
                    </h3>
                    {p?.sizes?.length ? (
                      <div className="cartOptions">
                        <label>
                          Size
                          <select
                            aria-label={"Size for " + name}
                            value={decodeURIComponent(id.split(":")[2] || "")}
                            onChange={(e) => resize(id, e.target.value)}
                          >
                            <option disabled value="">
                              Choose size
                            </option>
                            {p.sizes.map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                        {id.split(":")[1] && id.split(":")[1] !== "Default" && (
                          <span>
                            Color <b>{decodeURIComponent(id.split(":")[1])}</b>
                          </span>
                        )}
                      </div>
                    ) : (
                      id.includes(":") && (
                        <p>
                          {id
                            .split(":")
                            .slice(1)
                            .map(decodeURIComponent)
                            .join(" / ")}
                        </p>
                      )
                    )}
                    {price ? (
                      <Prices price={price} />
                    ) : (
                      <p>Unavailable · excluded from totals</p>
                    )}
                    <div className="quantity">
                      <button
                        aria-label={"Decrease " + name}
                        disabled={n === 1}
                        onClick={() => update(id, n - 1)}
                      >
                        <Minus size={16} />
                      </button>
                      <output>{n}</output>
                      <button
                        aria-label={"Increase " + name}
                        disabled={!price || n === 99}
                        onClick={() => update(id, n + 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="lineEnd">
                    <button
                      aria-label={"Remove " + name}
                      onClick={() => update(id, 0)}
                    >
                      <Trash2 size={18} />
                    </button>
                    {price && (
                      <strong>{money(price.now * n, price.currency)}</strong>
                    )}
                  </div>
                </article>
              );
            })}
            <button className="under mt-5" onClick={() => update(null)}>
              Clear cart
            </button>
          </div>
          <aside>
            <h2>
              Summary · {count} {count === 1 ? "item" : "items"}
            </h2>
            {[...totals].map(([group, t]) => (
              <div key={group} aria-live="polite">
                {t.demo && <small>Demo prices for preview designs</small>}
                <p>
                  Subtotal <span>{money(t.base, t.currency)}</span>
                </p>
                {t.base > t.now && (
                  <p>
                    Discount <span>−{money(t.base - t.now, t.currency)}</span>
                  </p>
                )}
                <strong>
                  Total <span>{money(t.now, t.currency)}</span>
                </strong>
              </div>
            ))}
            {rows.some(({ price }) => !price) ? (
              <p role="status">Remove unavailable items before checkout. You can choose a different option on the product page.</p>
            ) : rows.some(
              ({ p, id }) =>
                p?.sizes?.length &&
                !p.sizes.includes(decodeURIComponent(id.split(":")[2] || "")),
            ) ? (
              <p role="status">Choose a size for each item before checkout.</p>
            ) : (
              <Link href="/checkout" className="btn w-full">
                Proceed to checkout
              </Link>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
