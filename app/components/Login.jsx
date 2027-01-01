"use client";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import { Art } from "./Home";
import { api } from "./api";
export default function Login({ setUser, ready }) {
  const [visible, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    const { email, password } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return fail("Enter a valid email address.");
    if (!password || new TextEncoder().encode(password).length > 72)
      return fail("Enter your password (up to 72 bytes).");
    setBusy(true);
    fail("");
    try {
      setUser(await api("/auth/login", { email, password }));
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="wrap login grid md:grid-cols-2 items-center">
      <div className="panel hidden md:grid">
        <div className="label">Loomex / Design preview</div>
        <Art item={[6, "High Tide"]} />
        <h2>High tide</h2>
      </div>
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={submit}
        noValidate
      >
        <div className="label">
          <i /> Account
        </div>
        <h1>Welcome back</h1>
        <p>Log in to your Loomex account.</p>
        <label htmlFor="email">Email address</label>
        <input
          id="email"
          type="email"
          name="email"
          autoComplete="username"
          required
          placeholder="you@example.com"
        />
        <label htmlFor="password">Password</label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <button
            className="absolute top-0 right-0 h-full px-4"
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => toggle(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn w-full mt-7" disabled={busy || !ready}>
          {busy ? "Logging in…" : "Log in"} <ArrowRight />
        </button>
      </motion.form>
    </main>
  );
}
