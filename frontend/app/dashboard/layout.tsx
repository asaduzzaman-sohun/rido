"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { io } from "socket.io-client";
import Link from "next/link";
import { API_URL } from "@/lib/api";
import { dash } from "./dashboardApi";
import { QueryState } from "./shared";
import s from "./dashboard.module.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter(),
    dispatch = useDispatch();
  const [token, setToken] = useState("");
  const q = dash.useDashMeQuery(undefined, {
    skip: !token,
    pollingInterval: 30000,
  });
  useEffect(() => {
    function syncToken() {
      const saved = localStorage.getItem("rido.token") ?? "";
      setToken(saved);
      if (!saved) router.replace("/login");
    }
    function syncStorage(event: StorageEvent) {
      if (event.key === "rido.token") {
        dispatch(dash.util.resetApiState());
        syncToken();
      }
    }
    syncToken();
    window.addEventListener("rido-auth", syncToken);
    window.addEventListener("storage", syncStorage);
    return () => {
      window.removeEventListener("rido-auth", syncToken);
      window.removeEventListener("storage", syncStorage);
    };
  }, [router,dispatch]);
  useEffect(() => {
    if (q.error && "status" in q.error && q.error.status === 401) {
      localStorage.removeItem("rido.token");
      window.dispatchEvent(new Event("rido-auth"));
      dispatch(dash.util.resetApiState());
      router.replace("/login");
    }
    if (
      q.data &&
      (q.data.status === "blocked" ||
        q.data.status === "suspended" ||
        q.data.status === "pending")
    )
      router.replace("/status");
  }, [q.error, q.data, router, dispatch]);
  useEffect(() => {
    if (!token || q.data?.status !== "active") return;
    const socket = io(new URL(API_URL, window.location.origin).origin, {
      auth: { token },
    });
    const refresh = () =>
      dispatch(dash.util.invalidateTags(["Trips", "Account", "Members"]));
    socket.on("connect", refresh);
    socket.on("rides:changed", refresh);
    return () => {
      socket.disconnect();
    };
  }, [token, q.data?.status, dispatch]);
  return (
    <main className={s.shell}>
      {!token || q.data?.status !== "active" ? (
        <>
          <QueryState loading={!q.error} error={q.error} />
          {q.error && <button onClick={() => q.refetch()}>Try again</button>}
        </>
      ) : (
        <>
          <div className={s.header}>
            <div>
              <small>{q.data.role} dashboard</small>
              <h1>Hello, {q.data.name.split(" ")[0]}.</h1>
            </div>
            <details className={s.account}>
              <summary>My account</summary>
              <div>
                <Link href="/dashboard?view=profile">Profile & safety</Link>
                <button
                  onClick={() => {
                    localStorage.removeItem("rido.token");
                    localStorage.removeItem("rido.user");
                    dispatch(dash.util.resetApiState());
                    window.location.assign("/login");
                  }}
                >
                  Sign out
                </button>
              </div>
            </details>
          </div>
          {children}
        </>
      )}
    </main>
  );
}
