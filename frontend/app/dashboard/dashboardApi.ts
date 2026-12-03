import { api } from "@/lib/api";

export type Role = "rider" | "driver" | "admin";
export type Status =
  | "requested"
  | "accepted"
  | "picked_up"
  | "in_transit"
  | "completed"
  | "cancelled";
export type AccountStatus = "active" | "pending" | "blocked" | "suspended";
export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  phone: string;
  vehicle: string;
  emergencyContact: string;
  online: boolean;
}
export interface Ride {
  _id: string;
  pickup: string;
  destination: string;
  status: Status;
  fare: number;
  paymentMethod: string;
  rider: Pick<User, "_id" | "name" | "phone">;
  driver: Pick<User, "_id" | "name" | "phone" | "vehicle"> | null;
  pickupCoords?: [number, number];
  destinationCoords?: [number, number];
  driverLocation?: { lng: number; lat: number };
  history: { status: Status; at: string }[];
  createdAt: string;
}
export interface Booking {
  pickup: string;
  destination: string;
  paymentMethod: string;
  pickupCoords?: [number, number];
  destinationCoords?: [number, number];
}
interface Page<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}
type Filters = Record<string, string | number>;
const tagged = api.enhanceEndpoints({
  addTagTypes: ["Trips", "Members", "Account"],
});
export const dash = tagged.injectEndpoints({
  endpoints: (b) => ({
    dashMe: b.query<User, void>({
      query: () => "/me",
      providesTags: ["Account"],
    }),
    profile: b.mutation<
      User,
      Partial<Pick<User, "name" | "phone" | "vehicle" | "emergencyContact">>
    >({
      query: (body) => ({ url: "/me", method: "PATCH", body }),
      invalidatesTags: ["Account"],
    }),
    password: b.mutation<
      {token: string; user: User},
      { currentPassword: string; newPassword: string }
    >({ query: (body) => ({ url: "/me/password", method: "PATCH", body }) }),
    availability: b.mutation<User, boolean>({
      query: (online) => ({
        url: "/me/availability",
        method: "PATCH",
        body: { online },
      }),
      invalidatesTags: ["Account", "Trips"],
    }),
    estimate: b.mutation<{ fare: number }, Booking>({
      query: (body) => ({ url: "/rides/estimate", method: "POST", body }),
    }),
    book: b.mutation<Ride, Booking>({
      query: (body) => ({ url: "/rides", method: "POST", body }),
      invalidatesTags: ["Trips"],
    }),
    active: b.query<Ride | null, void>({
      query: () => "/rides/active",
      providesTags: ["Trips"],
    }),
    incoming: b.query<Ride[], void>({
      query: () => "/rides/incoming",
      providesTags: ["Trips"],
    }),
    trips: b.query<Page<Ride>, Filters>({
      query: (params) => ({ url: "/rides", params }),
      providesTags: ["Trips"],
    }),
    trip: b.query<Ride, string>({
      query: (id) => "/rides/" + id,
      providesTags: ["Trips"],
    }),
    transition: b.mutation<Ride, { id: string; status: Status | "rejected" }>({
      query: ({ id, status }) => ({
        url: "/rides/" + id + "/status",
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: ["Trips"],
    }),
    location: b.mutation<Ride, { id: string; lng: number; lat: number }>({
      query: ({ id, ...body }) => ({
        url: "/rides/" + id + "/location",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Trips"],
    }),
    earnings: b.query<
      {
        daily: number;
        weekly: number;
        monthly: number;
        total: number;
        series: { date: string; amount: number }[];
      },
      void
    >({ query: () => "/earnings", providesTags: ["Trips"] }),
    people: b.query<Page<User>, Filters>({
      query: (params) => ({ url: "/admin/users", params }),
      providesTags: ["Members"],
    }),
    moderate: b.mutation<User, { id: string; status: AccountStatus }>({
      query: ({ id, status }) => ({
        url: "/admin/users/" + id,
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: ["Members", "Trips"],
    }),
    analytics: b.query<
      {
        rideCount: number;
        revenue: number;
        activeDrivers: number;
        series: { date: string; rides: number; revenue: number }[];
      },
      void
    >({ query: () => "/admin/analytics", providesTags: ["Members", "Trips"] }),
  }),
});
export const labels: Record<Status, string> = {
  requested: "Requested",
  accepted: "Accepted",
  picked_up: "Picked up",
  in_transit: "In transit",
  completed: "Completed",
  cancelled: "Cancelled",
};
export const money = (amount: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount);
export const when = (v: string) =>
  new Date(v).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function errorMessage(e: unknown) {
  if (
    e &&
    typeof e === "object" &&
    "data" in e &&
    e.data &&
    typeof e.data === "object" &&
    "message" in e.data
  )
    return String(e.data.message);
  return "Unable to reach Rido. Check your connection and try again.";
}
