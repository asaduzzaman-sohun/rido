"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { dash } from "./dashboardApi";
import { Workspace } from "./Trips";
import { Accounts, Analytics, AuditLogs, Earnings, History } from "./Records";
import Profile from "./Profile";
import s from "./dashboard.module.css";
function Dashboard() {
  const q = dash.useDashMeQuery();
  const params = useSearchParams();
  const user = q.data;
  if (!user) return null;
  const menu =
    user.role === "admin"
      ? [
          ["overview", "Overview"],
          ["history", "Rides"],
          ["accounts", "Accounts & KYC"],
          ["audit", "Audit log"],
        ]
      : [
          ["overview", user.role === "driver" ? "Drive" : "Book a ride"],
          ["history", "Ride history"],
          ...(user.role === "driver" ? [["earnings", "Earnings"]] : []),
        ];
  menu.push(["profile", "Profile & safety"]);
  const view = menu.some(([id]) => id === params.get("view"))
    ? params.get("view")
    : "overview";
  return (
    <>
      <nav className={s.tabs} aria-label="Dashboard sections">
        {menu.map(([id, label]) => (
          <Link
            aria-current={view === id ? "page" : undefined}
            key={id}
            href={"/dashboard?view=" + id}
          >
            {label}
          </Link>
        ))}
      </nav>
      {view === "history" ? (
        <History admin={user.role === "admin"} />
      ) : view === "profile" ? (
        <Profile user={user} />
      ) : view === "accounts" ? (
        <Accounts />
      ) : view === "audit" ? (
        <AuditLogs />
      ) : view === "earnings" ? (
        <Earnings />
      ) : user.role === "admin" ? (
        <Analytics />
      ) : (
        <Workspace user={user} />
      )}
    </>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<p>Loading dashboard…</p>}>
      <Dashboard />
    </Suspense>
  );
}
