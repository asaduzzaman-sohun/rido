"use client";
import { useState } from "react";
import {
  dash,
  labels,
  money,
  when,
  type AccountStatus,
  type User,
} from "./dashboardApi";
import { RideCard } from "./Trips";
import { Field, Pager, QueryState, Stats, useFeedback } from "./shared";
import UiSelect from "@/components/UiSelect";
import s from "./dashboard.module.css";

function safeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const sanitized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function History({ admin = false }: { admin?: boolean }) {
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1);
  const q = dash.useTripsQuery({ ...filters, page });
  const [forceCancel, cancelling] = dash.useAdminForceCancelMutation();
  const adminFb = useFeedback();
  function exportCsv() {
    const items = q.currentData?.items ?? [];
    if (items.length === 0) return;
    const esc = safeCsvCell;
    const header = [
      "Date",
      "Pickup",
      "Destination",
      "Status",
      "Payment",
      "Fare (BDT)",
      "Rider",
      "Driver",
    ];
    const rows = items.map((r) => [
      new Date(r.createdAt).toISOString(),
      r.pickup,
      r.destination,
      r.status,
      r.paymentMethod,
      r.fare,
      r.rider?.name ?? "",
      r.driver?.name ?? "",
    ]);
    const csv = [header, ...rows].map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rido-trips-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className={s.card}>
      <div className={s.split}>
        <h2>{admin ? "Ride oversight" : "Ride history"}</h2>
        {q.currentData && q.currentData.items.length > 0 && (
          <button type="button" className={s.subtle} onClick={exportCsv}>
            Export CSV
          </button>
        )}
      </div>
      <form
        className={s.filters}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = Object.fromEntries(
            [...new FormData(form)]
              .filter(([, v]) => v !== "")
              .map(([k, v]) => [k, String(v)]),
          );
          const end = form.elements.namedItem("to") as HTMLInputElement;
          const max = form.elements.namedItem("maxFare") as HTMLInputElement;
          if (values.from && values.to && values.to < values.from) {
            end.setCustomValidity("End date must follow the start date.");
            end.reportValidity();
            return;
          }
          if (
            values.minFare &&
            values.maxFare &&
            Number(values.maxFare) < Number(values.minFare)
          ) {
            max.setCustomValidity("Maximum fare must be at least the minimum.");
            max.reportValidity();
            return;
          }
          setFilters(values);
          setPage(1);
        }}
        onInput={(e) => {
          for (const el of e.currentTarget.querySelectorAll("input"))
            el.setCustomValidity("");
        }}
      >
        <Field name="Search trips">
          <input name="search" placeholder="Pickup or destination" />
        </Field>
        <Field name="Status">
          <UiSelect
            name="status"
            ariaLabel="Filter by ride status"
            defaultValue=""
            options={[
              { value: "", label: "All statuses" },
              ...Object.entries(labels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field name="From">
          <input name="from" type="date" />
        </Field>
        <Field name="Through">
          <input name="to" type="date" />
        </Field>
        <Field name="Minimum fare (BDT)">
          <input name="minFare" type="number" min="0" />
        </Field>
        <Field name="Maximum fare (BDT)">
          <input name="maxFare" type="number" min="0" />
        </Field>
        {admin && (
          <>
            <Field name="Driver ID">
              <input name="driver" placeholder="Account ID" />
            </Field>
            <Field name="Rider ID">
              <input name="rider" placeholder="Account ID" />
            </Field>
          </>
        )}
        <button>Apply filters</button>
      </form>
      <QueryState loading={q.isFetching} error={q.error} />
      {q.currentData && (
        <>
          <p>
            {q.currentData.total} {q.currentData.total === 1 ? "ride" : "rides"}{" "}
            found
          </p>
          {admin && adminFb.notice}
          {q.currentData.items.length === 0 ? (
            <div className={s.emptyState}>
              <strong>No trips match your filters</strong>
              <p>Try clearing a filter or book your first ride from the workspace.</p>
            </div>
          ) : (
            <div className={s.results}>
              {q.currentData.items.map((ride) => (
                <div key={ride._id} style={{ display: "grid", gap: "0.4rem" }}>
                  <RideCard ride={ride} />
                  {admin &&
                    ride.status !== "completed" &&
                    ride.status !== "cancelled" && (
                      <div className={s.actions}>
                        <button
                          type="button"
                          className={s.subtle}
                          disabled={cancelling.isLoading}
                          onClick={() =>
                            adminFb.act(
                              () =>
                                forceCancel({
                                  id: ride._id,
                                  reason: "Force-cancelled by admin",
                                }).unwrap(),
                              "Active ride force-cancelled.",
                            )
                          }
                        >
                          Force-cancel stuck ride
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
          <Pager page={page} pages={q.currentData.pages} change={setPage} />
        </>
      )}
    </section>
  );
}
export function Accounts() {
  const [params, setParams] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1);
  const q = dash.usePeopleQuery({ ...params, page });
  const [change, state] = dash.useModerateMutation();
  const { act, notice } = useFeedback();

  function exportUsersCsv() {
    const items = q.currentData?.items ?? [];
    if (items.length === 0) return;
    const esc = safeCsvCell;
    const header = [
      "ID",
      "Name",
      "Email",
      "Role",
      "Status",
      "KYC Status",
      "Vehicle",
      "Plate",
      "License",
      "Rating",
    ];
    const rows = items.map((u) => [
      u._id,
      u.name,
      u.email,
      u.role,
      u.status,
      u.kycStatus ?? "",
      u.vehicle,
      u.vehiclePlate ?? "",
      u.licenseNumber ?? "",
      u.ratingCount ? `${u.ratingAvg?.toFixed(1)} (${u.ratingCount})` : "",
    ]);
    const csv = [header, ...rows].map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rido-users-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const action = (
    u: User,
    payload: { status?: AccountStatus; kycStatus?: "verified" | "rejected" },
    label: string,
  ) => (
    <button
      disabled={state.isLoading}
      className={s.subtle}
      onClick={() =>
        act(
          () => change({ id: u._id, ...payload }).unwrap(),
          "Account updated.",
        )
      }
    >
      {label}
    </button>
  );
  return (
    <section className={s.card}>
      <div className={s.split}>
        <h2>Accounts & Driver KYC</h2>
        {q.currentData && q.currentData.items.length > 0 && (
          <button type="button" className={s.subtle} onClick={exportUsersCsv}>
            Export CSV
          </button>
        )}
      </div>
      <form
        className={s.filters}
        onSubmit={(e) => {
          e.preventDefault();
          setParams(
            Object.fromEntries(
              [...new FormData(e.currentTarget)]
                .filter(([, v]) => v !== "")
                .map(([k, v]) => [k, String(v)]),
            ),
          );
          setPage(1);
        }}
      >
        <Field name="Search people">
          <input name="q" placeholder="Name or email" />
        </Field>
        <Field name="Role">
          <UiSelect
            name="role"
            ariaLabel="Filter by role"
            defaultValue=""
            options={[
              { value: "", label: "All roles" },
              { value: "rider", label: "Rider" },
              { value: "driver", label: "Driver" },
              { value: "admin", label: "Admin" },
            ]}
          />
        </Field>
        <Field name="Account status">
          <UiSelect
            name="status"
            ariaLabel="Filter by account status"
            defaultValue=""
            options={[
              { value: "", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "pending", label: "Pending" },
              { value: "blocked", label: "Blocked" },
              { value: "suspended", label: "Suspended" },
            ]}
          />
        </Field>
        <button>Apply filters</button>
      </form>
      {notice}
      <QueryState loading={q.isFetching} error={q.error} />
      {q.currentData?.items.length === 0 && <p>No matching accounts.</p>}
      {q.currentData?.items.map((u) => (
        <article className={s.person} key={u._id}>
          <div style={{ display: "grid", gap: "0.2rem" }}>
            <div className={s.actions}>
              <strong>{u.name}</strong>
              <span className={s.pill}>{u.role}</span>
              <span className={s.pill}>{u.status}</span>
              {u.role === "driver" && (
                <span className={s.ratingBadge}>
                  KYC: {u.kycStatus || "not_submitted"}
                </span>
              )}
            </div>
            <p>{u.email}</p>
            {u.role === "driver" && (u.vehicle || u.licenseNumber || u.vehiclePlate) && (
              <small>
                {[
                  u.vehicle && `Vehicle: ${u.vehicle}`,
                  u.vehiclePlate && `Plate: ${u.vehiclePlate}`,
                  u.licenseNumber && `License: ${u.licenseNumber}`,
                  u.nidNumber && `NID: ${u.nidNumber}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            )}
            <small>
              ID {u._id}
              {u.ratingCount
                ? ` · ★ ${u.ratingAvg?.toFixed(1)} (${u.ratingCount})`
                : ""}
            </small>
          </div>
          <div className={s.actions}>
            {u.role === "rider" &&
              action(
                u,
                { status: u.status === "blocked" ? "active" : "blocked" },
                u.status === "blocked" ? "Unblock rider" : "Block rider",
              )}
            {u.role === "driver" && (
              <>
                {action(
                  u,
                  u.status === "active"
                    ? { status: "suspended" }
                    : { status: "active", kycStatus: "verified" },
                  u.status === "active"
                    ? "Suspend driver"
                    : "Approve & verify KYC",
                )}
                {u.kycStatus !== "rejected" &&
                  u.status === "pending" &&
                  action(u, { kycStatus: "rejected" }, "Reject KYC")}
              </>
            )}
          </div>
        </article>
      ))}
      {q.currentData && (
        <Pager page={page} pages={q.currentData.pages} change={setPage} />
      )}
    </section>
  );
}
export function AuditLogs() {
  const [page, setPage] = useState(1);
  const q = dash.useAuditLogsQuery({ page });
  return (
    <section className={s.card}>
      <h2>Admin audit log</h2>
      <QueryState loading={q.isFetching} error={q.error} />
      {q.currentData?.items.length === 0 && (
        <div className={s.emptyState}>
          <strong>No admin actions recorded yet</strong>
          <p>Account approvals, suspensions, and KYC reviews appear here automatically.</p>
        </div>
      )}
      {q.currentData && q.currentData.items.length > 0 && (
        <>
          <ul className={s.reviewList}>
            {q.currentData.items.map((log) => (
              <li className={s.reviewItem} key={log._id}>
                <div className={s.split}>
                  <strong>{log.action}</strong>
                  <small>{when(log.createdAt)}</small>
                </div>
                <p>
                  By <strong>{log.actor?.name ?? "Admin"}</strong> →{" "}
                  {log.targetUser?.name ?? "Account"} (
                  {log.targetUser?.email ?? "—"})
                </p>
                {log.details && <small>{log.details}</small>}
              </li>
            ))}
          </ul>
          <Pager page={page} pages={q.currentData.pages} change={setPage} />
        </>
      )}
    </section>
  );
}
function BarChart({
  title,
  series,
  currency = false,
}: {
  title: string;
  series: { date: string; value: number }[];
  currency?: boolean;
}) {
  const max = Math.max(1, ...series.map((item) => item.value));
  return (
    <section className={s.chart}>
      <h3>{title}</h3>
      {series.length === 0 ? (
        <p>Trip activity will appear here.</p>
      ) : (
        <ul>
          {series.map((item) => (
            <li key={item.date}>
              <span>{item.date}</span>
              <i
                aria-hidden="true"
                style={{ width: (item.value / max) * 100 + "%" }}
              />
              <strong>{currency ? money(item.value) : item.value}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function Earnings() {
  const q = dash.useEarningsQuery();
  const v = q.data;
  const dailyGoal = 2500;
  const goalPct = v ? Math.min(100, Math.round((v.daily / dailyGoal) * 100)) : 0;

  function exportEarningsCsv() {
    if (!v || v.series.length === 0) return;
    const csv = [
      ["Date", "Gross Earnings (BDT)"].map(safeCsvCell).join(","),
      ...v.series.map((d) => [d.date, d.amount].map(safeCsvCell).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rido-driver-earnings.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className={s.card}>
      <div className={s.split}>
        <h2>Earnings & goals</h2>
        {v && v.series.length > 0 && (
          <button type="button" className={s.subtle} onClick={exportEarningsCsv}>
            Export CSV
          </button>
        )}
      </div>
      <QueryState loading={q.isLoading} error={q.error} />
      {v && (
        <>
          <div className={s.goalBox}>
            <div className={s.split}>
              <strong>Daily earnings goal ({money(dailyGoal)})</strong>
              <span className={s.ratingBadge}>{goalPct}% reached</span>
            </div>
            <div className={s.goalTrack}>
              <div className={s.goalFill} style={{ width: `${goalPct}%` }} />
            </div>
            <small>
              {v.daily >= dailyGoal
                ? "Daily goal achieved! Great work on Dhaka roads today."
                : `${money(dailyGoal - v.daily)} more to hit today’s target.`}
            </small>
          </div>
          <Stats
            items={[
              ["Today", money(v.daily)],
              ["Last 7 days", money(v.weekly)],
              ["Last 30 days", money(v.monthly)],
              ["Lifetime", money(v.total)],
            ]}
          />
          <BarChart
            title="Daily earnings"
            series={v.series.map((d) => ({ date: d.date, value: d.amount }))}
            currency
          />
        </>
      )}
    </section>
  );
}
export function Analytics() {
  const q = dash.useAnalyticsQuery();
  const pendingDrivers = dash.usePeopleQuery({
    role: "driver",
    status: "pending",
    page: 1,
  });
  const openRides = dash.useTripsQuery({ status: "requested", page: 1 });
  const [moderate, modState] = dash.useModerateMutation();
  const [forceCancel, cancelState] = dash.useAdminForceCancelMutation();
  const fb = useFeedback();
  const v = q.data;
  const pendingList = pendingDrivers.data?.items ?? [];
  const openList = openRides.data?.items ?? [];

  return (
    <div className={s.stack}>
      <section className={s.card}>
        <h2>Needs review</h2>
        {fb.notice}
        {pendingList.length === 0 && openList.length === 0 ? (
          <div className={s.emptyState}>
            <strong>All caught up</strong>
            <p>No pending driver approvals or waiting ride requests right now.</p>
          </div>
        ) : (
          <div className={s.stack}>
            {pendingList.length > 0 && (
              <div className={s.stack}>
                <h3>Pending driver approvals ({pendingList.length})</h3>
                {pendingList.slice(0, 4).map((d) => (
                  <article className={s.person} key={d._id}>
                    <div>
                      <strong>{d.name}</strong> · <small>{d.email}</small>
                      <p>
                        KYC: {d.kycStatus || "not_submitted"}
                        {d.vehicle ? ` · ${d.vehicle}` : ""}
                      </p>
                    </div>
                    <div className={s.actions}>
                      <button
                        type="button"
                        disabled={modState.isLoading}
                        onClick={() =>
                          fb.act(
                            () =>
                              moderate({
                                id: d._id,
                                status: "active",
                                ...(d.kycStatus === "submitted"
                                  ? { kycStatus: "verified" }
                                  : {}),
                              }).unwrap(),
                            `Approved ${d.name}.`,
                          )
                        }
                      >
                        Approve driver
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {openList.length > 0 && (
              <div className={s.stack}>
                <h3>Open ride requests ({openList.length})</h3>
                {openList.slice(0, 3).map((ride) => (
                  <div key={ride._id} style={{ display: "grid", gap: "0.4rem" }}>
                    <RideCard ride={ride} />
                    <div className={s.actions}>
                      <button
                        type="button"
                        className={s.subtle}
                        disabled={cancelState.isLoading}
                        onClick={() =>
                          fb.act(
                            () =>
                              forceCancel({
                                id: ride._id,
                                reason: "Cancelled by admin review",
                              }).unwrap(),
                            "Ride cancelled.",
                          )
                        }
                      >
                        Force-cancel ride
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section className={s.card}>
        <h2>Platform overview</h2>
        <QueryState loading={q.isLoading} error={q.error} />
        {v && (
          <>
            <Stats
              items={[
                ["Total rides", v.rideCount],
                ["Completed", v.completedRides ?? 0],
                ["Cancelled", v.cancelledRides ?? 0],
                ["Revenue", money(v.revenue)],
                ["Online drivers", v.activeDrivers],
                ["Pending drivers", v.pendingDrivers ?? 0],
                ["Total users", v.totalUsers ?? 0],
              ]}
            />
            <BarChart
              title="Ride volume"
              series={v.series.map((d) => ({ date: d.date, value: d.rides }))}
            />
            <BarChart
              title="Revenue trend"
              series={v.series.map((d) => ({ date: d.date, value: d.revenue }))}
              currency
            />
          </>
        )}
      </section>
    </div>
  );
}
