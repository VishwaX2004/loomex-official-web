"use client";
import { useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, LockKeyhole, UserRound } from "lucide-react";
import { Session } from "../components/Shell";
import { Avatar } from "../components/ProfileMenu";
import { api } from "../components/api";
import css from "./account.module.css";
import toast, { Toaster } from "react-hot-toast";
export default function Account() {
  const { user, setUser } = useContext(Session),
    router = useRouter(),
    [busy, set] = useState("");
  useEffect(() => {
    if (user === null) router.replace("/login?next=/account");
  }, [user, router]);
  if (!user) return <main className="wrap py-20">Loading account...</main>;
  async function save(action, form, file) {
    if (busy) return;
    set(action);
    try {
      let result;
      if (file) {
        if (file.size > 5242880) throw Error("Choose an image up to 5 MB.");
        const response = await fetch("/api/account/photo", {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-Loomex": "1",
          },
          body: file,
        });
        const body = await response.json();
        if (!response.ok) throw Error(body.error || "Photo upload failed.");
        result = body.data;
      } else {
        const { name, current, password, confirm } = Object.fromEntries(
          new FormData(form),
        );
        if (password !== confirm) throw Error("Passwords do not match.");
        result = await api(
          "/account/" + action,
          action === "profile" ? { name } : { current, password },
        );
        if (action === "password") form.reset();
      }
      setUser(result);
      toast.success(
        action === "password" ? "Password changed" : "Profile updated",
      );
    } catch (e) {
      toast.error(e.message);
    } finally {
      set("");
    }
  }
  return (
    <main className={"wrap " + css.page}>
      <Toaster />
      <div className={css.hero}>
        <Avatar user={user} />
        <div>
          <small>LOOMEX / MY ACCOUNT</small>
          <h1>{user.name}</h1>
          <label className={css.upload}>
            <Camera size={16} />
            {busy === "photo" ? "Uploading..." : "Change photo"}
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!!busy}
              onChange={(e) => {
                const f = e.target.files[0];
                if (f) save("photo", null, f);
                e.target.value = "";
              }}
            />
          </label>
          <p>
            JPG, PNG or WebP up to 5 MB. Anyone with the image link can view it.
          </p>
        </div>
      </div>
      <div className={css.grid}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save("profile", e.currentTarget);
          }}
        >
          <h2>
            <UserRound />
            Profile details
          </h2>
          <label>
            Display name
            <input
              name="name"
              defaultValue={user.name}
              required
              maxLength={80}
              autoComplete="name"
            />
          </label>
          <label>
            Email address
            <input type="email" value={user.email} readOnly />
          </label>
          <p>Your sign-in email cannot be changed.</p>
          <button className="btn" disabled={!!busy}>
            {busy === "profile" ? "Saving..." : "Save changes"}
          </button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save("password", e.currentTarget);
          }}
        >
          <h2>
            <LockKeyhole />
            Change password
          </h2>
          {["current", "password", "confirm"].map((k, i) => (
            <label key={k}>
              {["Current password", "New password", "Confirm new password"][i]}
              <input
                type="password"
                name={k}
                autoComplete={i ? "new-password" : "current-password"}
                required
                minLength={i ? 8 : 1}
                placeholder={i === 1 ? "8+ characters" : ""}
              />
            </label>
          ))}
          <button className="btn" disabled={!!busy}>
            {busy === "password" ? "Updating..." : "Update password"}
          </button>
        </form>
      </div>
    </main>
  );
}
