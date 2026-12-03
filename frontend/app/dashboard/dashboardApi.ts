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
export interface RatingEntry {
  score: number;
  comment: string;
  at: string;
}
export interface NearbyDriver {
  _id: string;
  name: string;
  vehicle: string;
  ratingAvg: number;
  ratingCount: number;
  distanceKm: number;
  etaMinutes: number;
  location?: { lng: number; lat: number };
}
export type KycStatus = "not_submitted" | "submitted" | "verified" | "rejected";
export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  phone: string;
  vehicle: string;
  vehicleType?: VehicleType;
  vehiclePlate?: string;
  licenseNumber?: string;
  nidNumber?: string;
  kycStatus?: KycStatus;
  kycNotes?: string;
  emergencyContact: string;
  online: boolean;
  location?: { lng: number; lat: number };
  ratingAvg?: number;
  ratingCount?: number;
}
export interface AuditEntry {
  _id: string;
  action: string;
  details: string;
  createdAt: string;
  actor?: { name: string; email: string } | null;
  targetUser?: { name: string; email: string; role: Role } | null;
}
export type VehicleType = "bike" | "cng" | "car" | "premier";
export interface Ride {
  _id: string;
  pickup: string;
  destination: string;
  status: Status;
  vehicleType?: VehicleType;
  fare: number;
  discount?: number;
  promoCode?: string;
  pickupOtp?: string;
  paymentMethod: string;
  rider: Pick<User, "_id" | "name" | "phone" | "ratingAvg" | "ratingCount">;
  driver: Pick<
    User,
    "_id" | "name" | "phone" | "vehicle" | "ratingAvg" | "ratingCount"
  > | null;
  pickupCoords?: [number, number];
  destinationCoords?: [number, number];
  driverLocation?: { lng: number; lat: number };
  distanceKm?: number;
  etaMinutes?: number;
  ratings?: {
    riderToDriver?: RatingEntry;
    driverToRider?: RatingEntry;
  };
  history: { status: Status; at: string }[];
  createdAt: string;
}
export interface Booking {
  pickup: string;
  destination: string;
  paymentMethod: string;
  vehicleType?: VehicleType;
  promoCode?: string;
  pickupCoords?: [number, number];
  destinationCoords?: [number, number];
}
export interface EstimateResult {
  fare: number;
  baseFare: number;
  discount: number;
  promoCode?: string;
  vehicleType: VehicleType;
  distanceKm?: number;
  etaMinutes?: number;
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
      Partial<
        Pick<
          User,
          "name" | "phone" | "vehicle" | "vehicleType" | "emergencyContact"
        >
      >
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
    updateDriverLocation: b.mutation<User, { lng: number; lat: number }>({
      query: (body) => ({
        url: "/me/location",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Account", "Trips"],
    }),
    nearbyDrivers: b.query<
      { count: number; radiusKm: number; drivers: NearbyDriver[] },
      { lng: number; lat: number; radiusKm?: number }
    >({
      query: (params) => ({ url: "/rides/nearby-drivers", params }),
      providesTags: ["Trips"],
    }),
    rateRide: b.mutation<
      Ride,
      { id: string; score: number; comment: string }
    >({
      query: ({ id, score, comment }) => ({
        url: "/rides/" + id + "/rating",
        method: "POST",
        body: { score, comment },
      }),
      invalidatesTags: ["Trips", "Account"],
    }),
    userReviews: b.query<
      {
        ratingAvg: number;
        ratingCount: number;
        items: {
          rideId: string;
          score: number;
          comment: string;
          at: string;
          byName: string;
        }[];
        page: number;
        pages: number;
        total: number;
      },
      { id: string; page?: number }
    >({
      query: ({ id, page = 1 }) => ({
        url: "/users/" + id + "/reviews",
        params: { page },
      }),
      providesTags: ["Trips", "Account"],
    }),
    estimate: b.mutation<EstimateResult, Booking>({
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
    transition: b.mutation<
      Ride,
      { id: string; status: Status | "rejected"; otp?: string; reason?: string }
    >({
      query: ({ id, ...body }) => ({
        url: "/rides/" + id + "/status",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Trips"],
    }),
    adminForceCancel: b.mutation<Ride, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({
        url: "/admin/rides/" + id + "/cancel",
        method: "PATCH",
        body: { reason: reason || "Cancelled by admin" },
      }),
      invalidatesTags: ["Trips", "Members"],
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
    moderate: b.mutation<
      User,
      {
        id: string;
        status?: AccountStatus;
        kycStatus?: "verified" | "rejected";
        kycNotes?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: "/admin/users/" + id,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Members", "Trips"],
    }),
    auditLogs: b.query<Page<AuditEntry>, { page?: number }>({
      query: (params) => ({ url: "/admin/audit-logs", params }),
      providesTags: ["Members"],
    }),
    analytics: b.query<
      {
        rideCount: number;
        completedRides?: number;
        cancelledRides?: number;
        revenue: number;
        activeDrivers: number;
        pendingDrivers?: number;
        totalUsers?: number;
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
