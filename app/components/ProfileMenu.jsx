"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, UserRound, LogOut } from "lucide-react";
import css from "../account/account.module.css";
export function Avatar({ user }) {
  const [broken, set] = useState("");
  return (
    <span className={css.avatar}>
      {user.avatar && broken !== user.avatar ? (
        <img alt="" src={user.avatar} onError={() => set(user.avatar)} />
      ) : (
        user.name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
export function ProfileMenu({ user, logout, closeNav }) {
  const [open, set] = useState(false),
    box = useRef(),
    button = useRef();
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!box.current?.contains(e.target)) set(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className={css.menu}
      ref={box}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          set(false);
          button.current.focus();
        }
      }}
    >
      <button
        ref={button}
        className={css.pill}
        aria-label={"Account menu for " + user.name}
        aria-expanded={open}
        onClick={() => {
          closeNav();
          set(!open);
        }}
      >
        <Avatar user={user} />
        <b>{user.name}</b>
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className={css.pop}>
          <strong>{user.name}</strong>
          <Link href="/account" onClick={() => set(false)}>
            <UserRound size={18} />
            Account
          </Link>
          <button
            onClick={() => {
              set(false);
              logout();
            }}
          >
            <LogOut size={18} />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
