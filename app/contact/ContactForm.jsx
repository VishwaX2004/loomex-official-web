"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "../components/api";
export default function ContactForm() {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [done, finish] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    fail("");
    try {
      await api("/contact", data);
      finish(true);
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }
  return done ? (
    <div className="empty" role="status">
      <h2>Thank you</h2>
      <p>Your message has been received.</p>
      <button className="under" onClick={() => finish(false)}>
        Write another message
      </button>
    </div>
  ) : (
    <form onSubmit={submit}>
      <label htmlFor="name">Name</label>
      <input
        id="name"
        name="name"
        autoComplete="name"
        required
        maxLength={100}
        pattern=".*\S.*"
      />
      <label htmlFor="email">Email address</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
      />
      <label htmlFor="message">Message</label>
      <textarea
        id="message"
        name="message"
        className="w-full border border-slate-400 rounded-lg p-3 resize-y"
        rows={5}
        required
        maxLength={1500}
      />
      <p className="text-sm mt-2">
        Loomex stores your message and contact details to respond to your
        enquiry.
      </p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="btn w-full mt-6">
        {busy ? "Sending…" : "Send message"}
        <ArrowRight />
      </button>
    </form>
  );
}
