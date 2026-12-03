"use client";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
export const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders(headers) {
      const token = typeof window !== "undefined" && localStorage.getItem("rido.token");
      if (token) headers.set("authorization", "Bearer " + token);
      return headers;
    }
  }),
  endpoints: () => ({})
});
