"use client";
import { useState } from "react";
import {
  dash,
  labels,
  money,
  type AccountStatus,
  type User,
} from "./dashboardApi";
import { RideCard } from "./Trips";
import { Field, Pager, QueryState, Stats, useFeedback } from "./shared";
import s from "./dashboard.module.css";

export function History({ admin = false }: { admin?: boolean }) {
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [page, setPage] = useState(1);
  const q = dash.useTripsQuery({ ...filters, page });
  function exportCsv() {
    const items = q.currentData?.items ?? [];
    if (items.length === 0) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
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
          <select name="status">
            <option value="">All statuses</option>
            {Object.entries(labels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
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
          {q.currentData.items.length === 0 ? (
            <div className={s.emptyState}>
              <strong>No trips match your filters</strong>
              <p>Try clearing a filter or book your first ride from the workspace.</p>
            </div>
          ) : (
            <div className={s.results}>
              {q.currentData.items.map((ride) => (
                <RideCard key={ride._id} ride={ride} />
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
  const action = (u: User, status: AccountStatus, label: string) => (
    <button
      disabled={state.isLoading}
      className={s.subtle}
      onClick={() =>
        act(
          () => change({ id: u._id, status }).unwrap(),
          "Account status updated.",
        )
      }
    >
      {label}
    </button>
  );
  return (
    <section className={s.card}>
      <h2>Accounts</h2>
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
          <select name="role">
            <option value="">All roles</option>
            <option value="rider">Rider</option>
            <option value="driver">Driver</option>
            <option value="admin">Admin</option>
          </select>
        </Field>
        <Field name="Account status">
          <select name="status">
            <option value="">All statuses</option>
            {["active", "pending", "blocked", "suspended"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <button>Apply filters</button>
      </form>
      {notice}
      <QueryState loading={q.isFetching} error={q.error} />
      {q.currentData?.items.length === 0 && <p>No matching accounts.</p>}
      {q.currentData?.items.map((u) => (
        <article className={s.person} key={u._id}>
          <div>
            <strong>{u.name}</strong>
            <p>{u.email}</p>
            <small>
              {u.role} · {u.status} · ID {u._id}
            </small>
          </div>
          <div className={s.actions}>
            {u.role === "rider" &&
              action(
                u,
                u.status === "blocked" ? "active" : "blocked",
                u.status === "blocked" ? "Unblock rider" : "Block rider",
              )}
            {u.role === "driver" &&
              action(
                u,
                u.status === "active" ? "suspended" : "active",
                u.status === "active" ? "Suspend driver" : "Approve driver",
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
  return (
    <section className={s.card}>
      <h2>Earnings</h2>
      <QueryState loading={q.isLoading} error={q.error} />
      {v && (
        <>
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
  const v = q.data;
  return (
    <section className={s.card}>
      <h2>Platform overview</h2>
      <QueryState loading={q.isLoading} error={q.error} />
      {v && (
        <>
          <Stats
            items={[
              ["Total rides", v.rideCount],
              ["Revenue", money(v.revenue)],
              ["Active drivers", v.activeDrivers],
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
  );
}
