"use client";
import { useState, useEffect, useContext } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast, { Toaster } from "react-hot-toast";
import { FaWhatsapp } from "react-icons/fa6";
import { CheckCircle, Truck, Landmark } from "lucide-react";
import { Session } from "../components/Shell";
import { useCart } from "../components/Cart";
import { api } from "../components/api";
import css from "./checkout.module.css";
const money = (v) =>
  "LKR " + v.toLocaleString("en-US", { maximumFractionDigits: 2 });
const login = "/login?next=/checkout";
function Receipt({ order: o }) {
  const bank = o.method === "Bank transfer",
    due = bank && o.payment === "Unpaid" && o.status !== "Cancelled";
  const message = [
    "Hello Loomex!",
    "",
    "*Order " + o.orderId + "*",
    "Payment method: " + (bank ? "Bank transfer" : "Cash on delivery"),
    "",
    "*Order details*",
    ...o.lines.flatMap((line) => [
      "- " + line.quantity + " x " + line.name,
      ...(line.variant ? ["  " + line.variant] : []),
    ]),
    "",
    "Subtotal: " + money(o.total - o.delivery),
    "Delivery: " + money(o.delivery),
    "*Total: " + money(o.total) + "*",
    ...(due ? ["", "Please verify the attached bank transfer slip and confirm receipt. Thank you!"] : []),
  ].join("\n");
  return (
    <section>
      <CheckCircle size={38} color="#168052" />
      <h1>Order placed</h1>
      <p>
        {o.orderId} / {o.status} / {o.method}
      </p>
      {due ? (
        <>
          <h2>Bank transfer</h2>
          <p>
            Transfer {money(o.total)} using {o.orderId} as the reference.
          </p>
          <dl>
            {[
              ["Account number", "93141088"],
              ["Account name", "W.A.C.C.Bandara"],
              ["Bank", "BOC"],
              ["Branch", "Pothuhera"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p>
            Attach your payment slip in WhatsApp so we can verify the transfer.
          </p>
        </>
      ) : (
        <p>
          {o.status === "Cancelled"
            ? "Order cancelled"
            : o.payment !== "Unpaid"
              ? o.payment
              : "Pay " + money(o.total) + " in cash on delivery."}
        </p>
      )}
      <a
        className="btn w-full mt-5"
        href={"https://wa.me/94702321986?text=" + encodeURIComponent(message)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <FaWhatsapp />
        {due ? "Send slip" : "Message us"} on WhatsApp
      </a>
      <p className="text-center mt-2">+94 70 232 1986</p>
    </section>
  );
}
export default function Checkout({ receipt = false }) {
  const { user, setUser } = useContext(Session),
    { items, update } = useCart(),
    router = useRouter();
  const [order, set] = useState(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [method, choose] = useState("COD");
  const email = user?.email,
    cart = receipt ? null : JSON.stringify(items);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("id");
    if (user === null) {
      router.replace(receipt && /^O[CB]\d{3,}$/.test(id)
        ? "/login?next=" + encodeURIComponent("/order-placed?id=" + id)
        : login);
      return;
    }
    if (!email || (!receipt && !items)) return;
    const ctrl = new AbortController();
    set(null);
    fail("");
    if (!receipt && !Object.keys(items).length) {
      if (!busy) fail("Your cart is empty.");
      return;
    }
    if (receipt && !/^O[CB]\d{3,}$/.test(id)) {
      fail("Order number missing or invalid.");
      return;
    }
    api(
      receipt ? "/checkout/" + encodeURIComponent(id) : "/checkout",
      receipt ? null : { cart: items },
      ctrl.signal,
    )
      .then((data) => {
        if (ctrl.signal.aborted) return;
        set(data);
        if (receipt)
          toast.success("Order " + data.orderId + " placed", {
            id: data.orderId,
          });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          fail(e.message);
          toast.error(e.message);
          if (e.message === "Please log in again.") setUser(null);
        }
      });
    return () => ctrl.abort();
  }, [email, user === null, receipt, cart, router]);
  async function confirm(e) {
    e.preventDefault();
    if (busy) return;
    const billing = Object.fromEntries(new FormData(e.currentTarget));
    lock(true);
    try {
      const result = await api("/checkout", {
        billing,
        method,
        cart: items,
        token: order.token,
      });
      router.replace("/order-placed?id=" + result.orderId);
      update();
    } catch (e) {
      toast.error(e.message);
      lock(false);
      if (e.message === "Please log in again.") setUser(null);
    }
  }
  const id =
    order?.orderId || (method === "COD" ? "OC" : "OB") + order?.draft?.slice(1);
  return (
    <main className={"wrap " + css.page}>
      <Toaster />
      {!order || !email ? (
        <section role="status">
          {error || "Loading order..."}{" "}
          {error && (
            <Link className="under" href="/cart">
              Return to cart
            </Link>
          )}
        </section>
      ) : (
        <form className={css.grid} onSubmit={confirm}>
          {receipt ? (
            <Receipt order={order} />
          ) : (
            <section>
              <div className="label">Loomex / {id}</div>
              <h1>Checkout</h1>
              <h2>Billing & delivery</h2>
              <p>
                {user.name} · {email}
              </p>
              <div className={css.fields}>
                {[
                  ["street", "Street address", "street-address"],
                  ["city", "City", "address-level2"],
                  ["postal", "Postal code", "postal-code"],
                  ["phone", "Phone number", "tel"],
                ].map(([k, label, auto]) => (
                  <label key={k}>
                    {label}
                    <input
                      required
                      maxLength={180}
                      name={k}
                      autoComplete={auto}
                      type={k === "phone" ? "tel" : "text"}
                      defaultValue={order.billing?.[k] || ""}
                    />
                  </label>
                ))}
              </div>
              <p>We'll save these details for your next order.</p>
              <fieldset>
                <legend>Payment method</legend>
                {["COD", "Bank transfer"].map((m) => (
                  <label key={m}>
                    <input
                      type="radio"
                      name="payment"
                      value={m}
                      checked={method === m}
                      onChange={() => choose(m)}
                    />
                    {m === "COD" ? <Truck /> : <Landmark />}
                    {m === "COD" ? "Cash on delivery" : m}
                  </label>
                ))}
              </fieldset>
            </section>
          )}
          <section>
            <div className="label">Order summary / {id}</div>
            <dl>
              {order.lines.map((l, i) => (
                <div key={i}>
                  <dt>
                    {l.name} × {l.quantity}
                    <small>
                      {l.productId} {l.variant}
                    </small>
                  </dt>
                  <dd>{money(l.price * l.quantity)}</dd>
                </div>
              ))}
              <div>
                <dt>Subtotal</dt>
                <dd>{money(order.total - order.delivery)}</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{money(order.delivery)}</dd>
              </div>
              <div className={css.total}>
                <dt>Total</dt>
                <dd>{money(order.total)}</dd>
              </div>
            </dl>
            {receipt ? (
              <>
                <p>{order.address}</p>
                <Link className="under mt-5" href="/shop">
                  Back to collection
                </Link>
              </>
            ) : (
              <>
                <button disabled={busy} className="btn w-full">
                  {busy ? "Placing order..." : "Confirm order"}
                </button>
                <Link href="/cart" className="block text-center mt-4 underline">
                  Edit cart
                </Link>
              </>
            )}
          </section>
        </form>
      )}
    </main>
  );
}
