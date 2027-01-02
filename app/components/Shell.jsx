"use client";
import { useState, useEffect, useRef } from "react";

import { CartProvider, useCart } from "./Cart";
import { SavedProvider, useSaved } from "./Saved";
import { Heart, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext } from "react";
import { MotionConfig } from "motion/react";
export const Session = createContext(null);
import { UserRound, Menu, X, LogOut } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { api } from "./api";

function Header({ user, setUser }) {
  const { count } = useCart();
  const { ids } = useSaved();
  const [open, toggle] = useState(false),
    [shadow, scroll] = useState(false),
    [logo, setLogo] = useState("/logo.png"),
    [error, setError] = useState("");
  const reduced = useReducedMotion(),
    pathname = usePathname(),
    [hash, setHash] = useState(""),
    trigger = useRef();
  useEffect(() => {
    api("/health")
      .then((d) => d.logo && setLogo(d.logo))
      .catch(() => {});
    const update = () => scroll(window.scrollY > 5);
    update();
    window.addEventListener("scroll", update);
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    toggle(false);
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, [pathname]);
  const links = () =>
    [
      ["/", "Home"],
      ["/shop", "Shop"],

      ["/#collections", "Collection"],
      ["/cart", "Cart"],
      ["/about", "About"],
      ["/contact", "Contact"],
    ].map(([to, label]) => (
      <Link
        key={to}
        href={to}
        aria-current={pathname + hash === to ? "page" : undefined}
        onClick={() => {
          toggle(false);
          setHash(to.includes("#") ? to.slice(1) : "");
          if (to === "/" && pathname === "/") window.scrollTo({ top: 0 });
        }}
      >
        {label}
      </Link>
    ));
  async function logout() {
    try {
      await api("/auth/logout", {});
      setUser(null);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <header
      className={shadow ? "raised" : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          trigger.current.focus();
        }
      }}
    >
      <div className="wrap bar flex items-center justify-between">
        <Link
          href="/"
          onClick={() => {
            toggle(false);
            setHash("");
            window.scrollTo({ top: 0 });
          }}
          className="brand flex items-center gap-3"
        >
          <img
            width="54"
            height="54"
            src={logo}
            onError={() => setLogo("/logo.png")}
            alt=""
          />
          <span>
            LOOMEX<small>APPAREL</small>
          </span>
        </Link>
        <nav className="hidden lg:flex gap-4 xl:gap-7">{links()}</nav>
        <div className="flex items-center gap-2">
          <Link
            href="/saved"
            className="savedLink"
            aria-current={pathname === "/saved" ? "page" : undefined}
            aria-label={"Saved designs (" + ids.length + ")"}
            onClick={() => toggle(false)}
          >
            <Heart size={21} />
            {ids.length > 0 && <span>{ids.length}</span>}
          </Link>
          <Link
            href="/cart"
            className="savedLink"
            aria-label={"Shopping cart, " + count + " items"}
            onClick={() => toggle(false)}
          >
            <ShoppingBag size={21} />
            {count > 0 && <span>{count}</span>}
          </Link>
          {user ? (
            <button
              className="account"
              onClick={logout}
              aria-label={"Log out " + user.name}
            >
              <span className="truncate max-w-20">{user.name}</span>
              <LogOut size={17} />
              Log out
            </button>
          ) : (
            <Link
              className="account"
              aria-current={pathname === "/login" ? "page" : undefined}
              href="/login"
            >
              <UserRound size={17} />
              Log in
            </Link>
          )}
          <button
            ref={trigger}
            className="lg:hidden p-3"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="mobile lg:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            {links()}
          </motion.nav>
        )}
      </AnimatePresence>
      {error && <p role="alert">{error}</p>}
    </header>
  );
}
export default function Shell({ children }) {
  return usePathname() === "/admin" ? children : <Store>{children}</Store>;
}
function Store({ children }) {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    let live = true;
    const check = () =>
      api("/auth/me")
        .then((u) => {
          if (live) setUser(u);
        })
        .catch(() => {
          if (live) setUser(null);
        });
    check();
    window.addEventListener("focus", check);
    return () => {
      live = false;
      window.removeEventListener("focus", check);
    };
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <Session.Provider value={{ user, setUser }}>
        <SavedProvider>
          <CartProvider>
            <Header user={user} setUser={setUser} />
            {children}
          </CartProvider>
        </SavedProvider>
      </Session.Provider>
    </MotionConfig>
  );
}
