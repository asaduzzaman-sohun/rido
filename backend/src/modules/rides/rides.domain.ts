import crypto from "node:crypto";
import { HttpError } from "../../core/errors/httpError";
import type { VehicleType } from "../../db/models";
import type { TripRequestInput } from "./rides.schema";

export const MAX_OTP_ATTEMPTS = 5;

export interface PromoRule {
  kind: "percent" | "flat";
  value: number;
  maxDiscount?: number;
  minFare?: number;
  maxUsesPerRider: number;
}

export const VEHICLE_RATES: Record<
  VehicleType,
  { base: number; perKm: number; flat: number; speedKmh: number }
> = {
  bike: { base: 30, perKm: 12, flat: 80, speedKmh: 28 },
  cng: { base: 45, perKm: 14, flat: 110, speedKmh: 22 },
  car: { base: 65, perKm: 18, flat: 150, speedKmh: 20 },
  premier: { base: 110, perKm: 26, flat: 240, speedKmh: 20 },
};

export const PROMOS: Record<string, PromoRule> = {
  DHAKA20: { kind: "percent", value: 20, maxDiscount: 80, maxUsesPerRider: 3 },
  RIDO50: { kind: "flat", value: 50, minFare: 120, maxUsesPerRider: 2 },
  WELCOME: { kind: "percent", value: 15, maxDiscount: 60, maxUsesPerRider: 1 },
};

export function haversineKm(a: [number, number], b: [number, number]): number {
  const [lon1, lat1] = a.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = b.map((v) => (v * Math.PI) / 180);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function estimateEtaMinutes(distanceKm: number, speedKmh = 25): number {
  return Math.max(2, Math.round((distanceKm / speedKmh) * 60));
}

export function calculateQuote(
  data: Pick<
    TripRequestInput,
    "vehicleType" | "pickupCoords" | "destinationCoords" | "promoCode"
  >,
) {
  const rate = VEHICLE_RATES[data.vehicleType];
  let distanceKm: number | undefined;
  let etaMinutes: number | undefined;
  let baseFare = rate.flat;

  if (data.pickupCoords && data.destinationCoords) {
    const raw = haversineKm(data.pickupCoords, data.destinationCoords);
    distanceKm = Math.round(raw * 1.25 * 100) / 100;
    etaMinutes = estimateEtaMinutes(distanceKm, rate.speedKmh);
    baseFare = Math.round(rate.base + rate.perKm * 1.25 * raw);
  }

  let discount = 0;
  let appliedPromo: string | undefined;
  const normalizedPromo = data.promoCode?.trim().toUpperCase();
  if (normalizedPromo) {
    const promo = PROMOS[normalizedPromo];
    if (!promo) {
      throw new HttpError(
        400,
        "Invalid promo code. Try DHAKA20, RIDO50, or WELCOME.",
      );
    }
    if (promo.minFare && baseFare < promo.minFare) {
      throw new HttpError(
        400,
        `Promo ${normalizedPromo} requires a minimum fare of BDT ${promo.minFare}`,
      );
    }
    discount =
      promo.kind === "percent"
        ? Math.min(
            Math.round((baseFare * promo.value) / 100),
            promo.maxDiscount ?? baseFare,
          )
        : Math.min(promo.value, baseFare);
    appliedPromo = normalizedPromo;
  }

  return {
    fare: Math.max(30, baseFare - discount),
    baseFare,
    discount,
    promoCode: appliedPromo,
    vehicleType: data.vehicleType,
    distanceKm,
    etaMinutes,
  };
}

export function generatePickupOtp(): string {
  return String(crypto.randomInt(1000, 10000));
}

export function assertPaymentMethodAllowed(
  paymentMethod: "cash" | "wallet" | "card",
  env: { NODE_ENV?: string; ALLOW_SANDBOX_PAYMENTS?: string },
): void {
  if (
    env.NODE_ENV === "production" &&
    env.ALLOW_SANDBOX_PAYMENTS !== "true" &&
    paymentMethod !== "cash"
  ) {
    throw new HttpError(
      400,
      "Digital card and wallet payments require a verified gateway in production. Please choose Cash.",
    );
  }
}

export function maskDriverDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "Rido Driver";
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export function coarsenCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function verifyPickupOtpConstantTime(
  expectedOtp: string,
  providedOtp: string,
): boolean {
  const a = Buffer.from(expectedOtp.trim(), "utf8");
  const b = Buffer.from(providedOtp.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function previousRideStateForProgress(
  nextStatus: "picked_up" | "in_transit" | "completed",
): "accepted" | "picked_up" | "in_transit" {
  const map = {
    picked_up: "accepted",
    in_transit: "picked_up",
    completed: "in_transit",
  } as const;
  return map[nextStatus];
}

export function summarizeEarningsSeries(
  series: { date: string; amount: number }[],
  nowMs = Date.now(),
) {
  const bd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" });
  const dayMs = 86_400_000;
  const sumSince = (since: string) =>
    series
      .filter((row) => row.date >= since)
      .reduce((acc, row) => acc + row.amount, 0);

  return {
    daily: sumSince(bd.format(nowMs)),
    weekly: sumSince(bd.format(nowMs - 6 * dayMs)),
    monthly: sumSince(bd.format(nowMs - 29 * dayMs)),
    total: sumSince(""),
    series,
  };
}
