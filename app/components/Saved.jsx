"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Heart } from "lucide-react";
const Saved = createContext(null);
const key = "loomex.saved.v1";
export function useSaved() {
  return useContext(Saved);
}
export function SavedProvider({ children }) {
  const [ids, set] = useState([]),
    [error, fail] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        const list = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(list))
          set(list.filter((id) => typeof id === "string"));
      } catch {
        fail(true);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function toggle(id) {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      fail(true);
    }
  }
  return (
    <Saved.Provider value={{ ids, toggle }}>
      {children}
      {error && (
        <div
          className="fixed bottom-3 left-3 p-3 bg-white shadow-lg"
          role="status"
        >
          Saved designs will last only until you reload.
        </div>
      )}
    </Saved.Provider>
  );
}
export function SaveButton({ product }) {
  const { ids, toggle } = useSaved(),
    active = ids.includes(product._id);
  return (
    <button
      className="saveDesign"
      onClick={() => toggle(product._id)}
      aria-label={(active ? "Remove from saved: " : "Save ") + product.name}
      aria-pressed={active}
    >
      <Heart size={20} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
