"use client";
import { useEffect, useContext } from "react";
import { useRouter } from "next/navigation";
import { Session } from "../components/Shell";
import Login from "../components/Login";
export default function LoginPage() {
  const { user, setUser } = useContext(Session);
  const router = useRouter();
  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);
  return user ? null : <Login setUser={setUser} ready={user !== undefined} />;
}
