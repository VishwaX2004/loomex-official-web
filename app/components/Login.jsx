"use client";
import { useReducedMotion } from "./useReducedMotion";
import Link from "next/link";
import { Session } from "./Shell";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import Studio from "./Studio";
import { api } from "./api";
function returnPath() {
  const path = new URLSearchParams(location.search).get("next") || "";
  return path === "/checkout" || path === "/account" || /^\/order-placed\?id=O[CB]\d{3,}$/.test(path)
    ? path : "/";
}
export default function Login({ register = false }) {
  const { user, setUser } = useContext(Session);
  const router = useRouter();
  useEffect(() => {
    if (user) router.replace(returnPath());
  }, [user, router]);
  const ready = user === null;
  const title = register ? "Black Sakura" : "High Tide";
  const reduced = useReducedMotion();
  const [visible, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    const { name, email, password, confirmation } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (register && !name.trim()) return fail("Enter your name.");
    const staff = !register && /^[a-z0-9_.-]{3,40}$/i.test(email.trim());
    if (!staff && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return fail(
        register
          ? "Enter a valid email address."
          : "Enter a valid email address or admin username.",
      );
    if (register && (!password.trim() || [...password].length < 8))
      return fail("Use at least 8 characters.");
    if (!password || new TextEncoder().encode(password).length > 72)
      return fail("Enter your password (up to 72 bytes).");
    if (register && confirmation !== password)
      return fail("Passwords do not match.");
    setBusy(true);
    fail("");
    try {
      if (staff) {
        await api("/admin/login", { username: email.trim(), password });
        return router.replace("/admin");
      }
      setUser(
        await api(register ? "/auth/register" : "/auth/login", {
          name,
          email: email.trim(),
          password,
        }),
      );
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (user) return null;
  return (
    <main className="login">
      <div className="panel">
        <div className="label">Loomex Apparel</div>
        <Studio title={title} index={register ? 2 : 1} direction={1} />
        <h2>{title}</h2>
      </div>
      <motion.form
        initial={
          reduced
            ? false
            : { opacity: 0.2, y: 18, rotateX: 8, rotateY: -5, scale: 0.97 }
        }
        style={{ transformPerspective: 1100 }}
        transition={{ duration: 0.65, ease: [0.2, 0.75, 0.22, 1] }}
        animate={{ opacity: 1, y: 0, rotateX: 0, rotateY: 0, scale: 1 }}
        onSubmit={submit}
        noValidate
      >
        <nav aria-label="Account access">
          {[
            ["/login", "Log in"],
            ["/register", "Register"],
          ].map(([href, text]) => (
            <Link
              key={href}
              href={href}
              onClick={(e) => {
                const next = returnPath();
                if (next !== "/") {
                  e.preventDefault();
                  router.push(href + "?next=" + encodeURIComponent(next));
                }
              }}
              aria-current={
                (href === "/register") === register ? "page" : undefined
              }
            >
              {text}
            </Link>
          ))}
        </nav>
        <h1>{register ? "Create account" : "Welcome back"}</h1>
        <div className="credentials">
          {register && (
            <div>
              <label htmlFor="name">Full name</label>
              <input
                id="name"
                name="name"
                autoComplete="name"
                required
                maxLength={80}
              />
            </div>
          )}
          <div>
            <label htmlFor="email">
              {register ? "Email address" : "Email address or admin username"}
            </label>
            <input
              id="email"
              type={register ? "email" : "text"}
              autoCapitalize="none"
              spellCheck={false}
              name="email"
              autoComplete="username"
              maxLength={180}
              required
              placeholder={register ? "you@example.com" : "Email or username"}
            />
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={register ? "8+ characters" : undefined}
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
          </div>
          {register && (
            <div>
              <label htmlFor="confirmation">Confirm password</label>
              <input
                id="confirmation"
                name="confirmation"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                required
                placeholder="Repeat password"
              />
            </div>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn w-full" disabled={busy || !ready}>
          {busy
            ? register
              ? "Creating account..."
              : "Logging in..."
            : register
              ? "Create account"
              : "Log in"}{" "}
          <ArrowRight />
        </button>
      </motion.form>
    </main>
  );
}
