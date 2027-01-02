import Thumbnail from "../components/Thumbnail";
﻿import { useState } from "react";
import { Search, X, SlidersHorizontal } from "lucide-react";
import css from "./shop.module.css";

// Original mockups predate catalog color metadata.
const originals = {
  "Black Sakura Tee": "Black",
  "Koi Current Tee": "White",
  "Midnight Blade Tee": "Black",
  "Crimson Lily Tee": "White",
  "Black Kitsune Mask Tee": "Black",
  "Azure Phantom Tee": "Black",
  "After Dusk Tee": "Black",
  "Golden Silence Tee": "Black",
  "High Tide Tee": "White",
  "Crimson Bloom Tee": "White",
};
const colors = (p) =>
  p.colors?.length ? p.colors : [originals[p.name]].filter(Boolean);
const price = (p) => (p.preview ? null : (p.discountedPrice ?? p.price));
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/t[ -]?shirts?/g, "tee")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function filterProducts(items, f) {
  if (!items) return;
  const words = normalize(f.q || "").split(" ");
  const result = items.filter((p) => {
    const text = normalize(
      [
        p.productId,
        p.name,
        p.category,
        p.description,
        p.badge,
        ...colors(p),
      ].join(" "),
    );
    const value = price(p);
    return (
      words.every((w) => text.includes(w)) &&
      (!f.color || colors(p).includes(f.color)) &&
      (!f.category || p.category === f.category) &&
      (!f.size || p.sizes?.includes(f.size)) &&
      (!f.min || (value != null && value >= Number(f.min))) &&
      (!f.max || (value != null && value <= Number(f.max)))
    );
  });
  if (f.sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
  if (["low", "high"].includes(f.sort))
    result.sort((a, b) =>
      price(a) == null
        ? Number(price(b) != null)
        : price(b) == null
          ? -1
          : (price(a) - price(b)) * (f.sort === "low" ? 1 : -1),
    );
  return result;
}
export function ShopTools({ items = [], count, filters: f, change }) {
  const [open, toggle] = useState(false);
  const set = (key, value) => change({ ...f, [key]: value });
  const options = (get) => [...new Set(items.flatMap(get).filter(Boolean))];
  const art = items.find((p) => p.name === "Ryu Dragon Tee")?.imageUrls?.[0];
  const active = ["min", "max", "size", "category", "color"].filter(
    (k) => f[k],
  ).length;
  return (
    <div className={css.shop}>
      <div className={css.banner}>
        {art && <Thumbnail key={art} loading="eager" fetchPriority="high" alt="" sizes="(max-width: 700px) 110vw, 80vw" src={art}
          onLoad={(event) => event.currentTarget.classList.add(css.artReady)}
          onError={(event) => { event.currentTarget.hidden = true; }}
        />}
        <div>
          <small>LOOMEX / APPAREL</small>
          <h1>The collection</h1>
        </div>
      </div>
      <div className={css.tools}>
        <div className={css.search}>
          <Search size={20} />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by name, print or color"
            value={f.q || ""}
            onChange={(e) => set("q", e.target.value)}
          />
          {f.q && (
            <button aria-label="Clear search" onClick={() => set("q", "")}>
              <X size={18} />
            </button>
          )}
        </div>
        <button
          className={css.toggle}
          aria-expanded={open}
          aria-controls="filters"
          onClick={() => toggle(!open)}
        >
          <SlidersHorizontal size={17} /> Filters {active || ""}
        </button>
        <select
          aria-label="Sort products"
          value={f.sort || ""}
          onChange={(e) => set("sort", e.target.value)}
        >
          <option value="">Newest first</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
          <option value="name">Name: A to Z</option>
        </select>
      </div>
      <div className={css.row}>
        <div className={css.chips}>
          {["", ...options(colors)].map((c) => (
            <button
              key={c}
              aria-pressed={(f.color || "") === c}
              onClick={() => set("color", c)}
            >
              {c && <i style={{ backgroundColor: c }} />}
              {c || "All colors"}
            </button>
          ))}
        </div>
        <span role="status">
          {count == null ? "" : count + " of " + items.length + " designs"}
        </span>
      </div>
      <div id="filters" hidden={!open} className={css.panel}>
        {Object.entries({
          category: options((p) => p.category),
          size: options((p) => p.sizes || []),
        }).map(
          ([k, list]) =>
            list.length > 0 && (
              <label key={k}>
                {k}
                <select
                  value={f[k] || ""}
                  onChange={(e) => set(k, e.target.value)}
                >
                  <option value="">All</option>
                  {list.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ),
        )}
        {["min", "max"].map((k) => (
          <label key={k}>
            {k} price (LKR)
            <input
              type="number"
              min="0"
              step="any"
              placeholder={k === "min" ? "0" : "Any"}
              value={f[k] || ""}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
        {f.min && f.max && +f.min > +f.max && (
          <p role="alert">Minimum price exceeds maximum.</p>
        )}
      </div>
      {(active > 0 || f.q || f.sort) && (
        <button className={css.reset} onClick={() => change({})}>
          Clear all <X size={15} />
        </button>
      )}
    </div>
  );
}
