"use client";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders(headers) {
      const token =
        typeof window !== "undefined" && localStorage.getItem("rido.token");
      if (token) headers.set("authorization", "Bearer " + token);
      return headers;
    },
  }),
  endpoints: () => ({}),
});

export async function signOutSession(): Promise<void> {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem("rido.token");
  localStorage.removeItem("rido.token");
  localStorage.removeItem("rido.user");
  window.dispatchEvent(new Event("rido-auth"));

  if (token) {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Best-effort network revocation; local session is already cleared
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_CACHE" });
  }
  if ("caches" in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {
      // Ignore cache API errors
    }
  }
}
