"use client";
import { useState, type ReactNode } from "react";
import { errorMessage } from "./dashboardApi";
import s from "./dashboard.module.css";

export function useFeedback() {
  const [notice, setNotice] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  async function act<T>(fn: () => Promise<T>, message: string) {
    setNotice(null);
    try {
      const value = await fn();
      setNotice({ message, error: false });
      return { value };
    } catch (e) {
      setNotice({ message: errorMessage(e), error: true });
      return null;
    }
  }
  return {
    act,
    notice: notice && (
      <p
        className={notice.error ? s.error : s.success}
        role={notice.error ? "alert" : "status"}
      >
        {notice.message}
      </p>
    ),
  };
}
export function QueryState({
  loading,
  error,
}: {
  loading: boolean;
  error: unknown;
}) {
  if (error)
    return (
      <p className={s.error} role="alert">
        {errorMessage(error)}
      </p>
    );
  if (loading)
    return (
      <div aria-busy="true" aria-label="Loading" className={s.skeletonGroup}>
        <div className={s.skeletonBar} style={{ width: "42%" }} />
        <div className={s.skeletonBar} style={{ width: "100%" }} />
        <div className={s.skeletonBar} style={{ width: "78%" }} />
      </div>
    );
  return null;
}
export function Field({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <label className={s.field}>
      <span>{name}</span>
      {children}
    </label>
  );
}
export function Pager({
  page,
  pages,
  change,
}: {
  page: number;
  pages: number;
  change: (n: number) => void;
}) {
  if (pages < 2) return null;
  return (
    <div className={s.actions}>
      <button
        className={s.subtle}
        disabled={page <= 1}
        onClick={() => change(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button
        className={s.subtle}
        disabled={page >= pages}
        onClick={() => change(page + 1)}
      >
        Next
      </button>
    </div>
  );
}
export function Stats({ items }: { items: [string, string | number][] }) {
  return (
    <dl className={s.stats}>
      {items.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
