import { useState } from "react";
import { Download } from "lucide-react";

function download(columns, rows, currency, view) {
  const cell = (value) => {
    const text = String(value);
    return (
      '"' +
      (/^[=+@\s-]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  };
  const csv = [columns, ...rows]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "loomex-" + view + "-" + currency + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Reports({ data, days }) {
  const [view, choose] = useState("Daily");
  const [selected, select] = useState("");
  const [sort, order] = useState("Default");
  const total = data.totals.find((t) => t._id === selected) || data.totals[0];
  const currency = total?._id || "LKR";
  const amount = total?.amount || 0;
  const count = total?.count || 0;
  const fmt = (n) =>
    n.toLocaleString("en-GB", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const daily = data.daily.filter((r) => r._id.currency === currency);
  const peak = daily.reduce(
    (best, r) => (!best || best.amount < r.amount ? r : best),
    null,
  );
  const products = view === "Top 10 products";
  const grouped = new Map();
  for (const r of daily) {
    const name = r._id.day.slice(0, view === "Monthly" ? 7 : 10);
    const row = grouped.get(name) || { name, qty: 0, value: 0 };
    row.qty += r.count;
    row.value += r.amount;
    grouped.set(name, row);
  }
  const rows = products
    ? data.designs
        .filter((r) => r._id.currency === currency)
        .map((r) => ({ name: r._id.name, qty: r.units, value: r.amount }))
    : [...grouped.values()];
  if (sort !== "Default") rows.sort((a, b) => b[sort] - a[sort]);
  const columns = [
    products ? "Design" : view === "Monthly" ? "Month" : "Payment date",
    products ? "Units" : "Orders",
    products ? "Per unit" : "Avg. order",
    "Revenue",
    "Share",
  ];
  const entries = rows.map((r) => [
    r.name,
    r.qty,
    (r.value / r.qty).toFixed(2),
    r.value.toFixed(2),
    (amount ? (100 * r.value) / amount : 0).toFixed(1) + "%",
  ]);
  return (
    <div className="reportBook">
      <section className="statement">
        <div className="statementHead">
          <span>
            SALES STATEMENT / {days ? "LAST " + days + " DAYS" : "ALL TIME"}
          </span>
          {data.totals.length > 1 && (
            <select
              aria-label="Report currency"
              value={currency}
              onChange={(e) => select(e.target.value)}
            >
              {data.totals.map((t) => (
                <option key={t._id}>{t._id}</option>
              ))}
            </select>
          )}
        </div>
        <h2>
          {currency} {fmt(amount)}
        </h2>
        <div className="facts">
          <div>
            Paid orders<b>{count}</b>
          </div>
          <div>
            Average order<b>{count ? fmt(amount / count) : "—"}</b>
          </div>
          <div>
            Best sales day<b>{peak ? peak._id.day : "—"}</b>
          </div>
          <div>
            Peak revenue<b>{peak ? fmt(peak.amount) : "—"}</b>
          </div>
        </div>
      </section>
      <section>
        <div className="reportTools">
          {["Daily", "Monthly", "Top 10 products"].map((t) => (
            <button
              key={t}
              aria-pressed={view === t}
              onClick={() => {
                choose(t);
                order("Default");
              }}
            >
              {t}
            </button>
          ))}
          <select
            aria-label="Sort breakdown"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            <option value="Default">
              {products ? "Most units" : "Newest first"}
            </option>
            <option value="value">Highest revenue</option>
            {!products && <option value="qty">Most orders</option>}
          </select>
          <button
            className="primary"
            disabled={!entries.length}
            onClick={() =>
              download(
                columns.map((c, i) =>
                  i === 2 || i === 3 ? c + " (" + currency + ")" : c,
                ),
                entries,
                currency,
                view,
              )
            }
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
        <p>
          Paid orders only &middot; Colombo time &middot; {currency} &middot;
          Share of selected revenue
        </p>
        {rows.length ? (
          <div className="reportScroll" tabIndex={0}>
            <table aria-label={view + " sales"}>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.name}>
                    <th scope="row">{r.name}</th>
                    <td>{r.qty}</td>
                    <td>{fmt(r.value / r.qty)}</td>
                    <td>
                      <b>{fmt(r.value)}</b>
                    </td>
                    <td>
                      <div className="ratio">
                        <progress max={Math.max(amount, 1)} value={r.value} />
                        {entries[i][4]}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="blank">
            <h2>No paid sales for this period</h2>
            <p>Choose a longer period or check payment status in Orders.</p>
          </div>
        )}
      </section>
    </div>
  );
}
