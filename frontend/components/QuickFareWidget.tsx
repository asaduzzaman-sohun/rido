"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpDown } from "lucide-react";
import { useUi } from "@/lib/UiContext";

export const DHAKA_HUBS: Record<string, [number, number]> = {
  "Dhanmondi 27, Dhaka": [90.3744, 23.7568],
  "Gulshan 1, Dhaka": [90.4168, 23.7807],
  "Banani 11, Dhaka": [90.4011, 23.7937],
  "Farmgate, Dhaka": [90.3891, 23.7574],
  "Dhaka University, Dhaka": [90.3931, 23.733],
  "Dhaka Airport, Dhaka": [90.4006, 23.8513],
};

export const VEHICLE_TIERS = [
  { id: "bike", name: "Rido Bike", seats: "1 seat", base: 30, perKm: 12, speedKmh: 28 },
  { id: "cng", name: "Rido CNG", seats: "3 seats", base: 45, perKm: 14, speedKmh: 22 },
  { id: "car", name: "Rido Car", seats: "4 seats", base: 65, perKm: 18, speedKmh: 20 },
  { id: "premier", name: "Premier", seats: "4 seats · AC+", base: 110, perKm: 26, speedKmh: 20 },
] as const;

function estimateRoute(
  a: [number, number],
  b: [number, number],
  tier: (typeof VEHICLE_TIERS)[number],
) {
  const [lon1, lat1] = a.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = b.map((v) => (v * Math.PI) / 180);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  const rawKm = 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
  const roadKm = Math.round(rawKm * 1.25 * 10) / 10;
  const fare = Math.round(tier.base + tier.perKm * 1.25 * rawKm);
  const mins = Math.max(5, Math.round((roadKm / tier.speedKmh) * 60));
  return { roadKm, fare, mins };
}

const HUB_NAMES = Object.keys(DHAKA_HUBS);

export default function QuickFareWidget() {
  const { t } = useUi();
  const [pickup, setPickup] = useState(HUB_NAMES[0]);
  const [destination, setDestination] = useState(HUB_NAMES[1]);
  const [tierId, setTierId] = useState<(typeof VEHICLE_TIERS)[number]["id"]>("car");

  const same = pickup === destination;
  const activeTier =
    VEHICLE_TIERS.find((v) => v.id === tierId) ?? VEHICLE_TIERS[2];
  const quote = same
    ? null
    : estimateRoute(DHAKA_HUBS[pickup], DHAKA_HUBS[destination], activeTier);

  const href = `/dashboard?pickup=${encodeURIComponent(pickup)}&destination=${encodeURIComponent(destination)}`;

  return (
    <section className="rd-estimator" aria-labelledby="rd-est-heading">
      <div className="rd-est-copy">
        <span className="rd-tag">
          {t("Instant fare preview", "তাৎক্ষণিক ভাড়া হিসাব")}
        </span>
        <h2 id="rd-est-heading">
          {t("Know your fare before you book.", "বুক করার আগেই জানুন নির্দিষ্ট ভাড়া।")}
        </h2>
        <p>
          {t(
            "Compare Bike, CNG, Car, and Premier fares across Dhaka hubs. Quotes lock in as soon as you request your ride.",
            "ঢাকার যেকোনো রুটে বাইক, সিএনজি, কার ও প্রিমিয়ারের ভাড়া তুলনা করুন — রাইড রিকোয়েস্ট করলেই ভাড়া লক হয়ে যাবে।",
          )}
        </p>
      </div>
      <div className="rd-est-box">
        <div className="rd-est-inputs">
          <label className="rd-est-field">
            <span>{t("Pickup", "পিকআপ")}</span>
            <select value={pickup} onChange={(e) => setPickup(e.target.value)}>
              {HUB_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="rd-swap"
            aria-label="Swap pickup and destination"
            onClick={() => {
              setPickup(destination);
              setDestination(pickup);
            }}
          >
            <ArrowUpDown size={16} />
          </button>
          <label className="rd-est-field">
            <span>{t("Destination", "গন্তব্য")}</span>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              {HUB_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rd-vehicles" role="radiogroup" aria-label="Vehicle type">
          {VEHICLE_TIERS.map((tier) => {
            const est = same
              ? null
              : estimateRoute(DHAKA_HUBS[pickup], DHAKA_HUBS[destination], tier);
            return (
              <button
                key={tier.id}
                type="button"
                className={`rd-veh-btn ${tier.id === tierId ? "rd-veh-active" : ""}`}
                aria-pressed={tier.id === tierId}
                onClick={() => setTierId(tier.id)}
              >
                <strong>{tier.name}</strong>
                <small>{est ? `BDT ${est.fare}` : tier.seats}</small>
              </button>
            );
          })}
        </div>

        <div className="rd-est-result">
          {quote ? (
            <>
              <div>
                <small>
                  {activeTier.name} · {activeTier.seats}
                </small>
                <strong>BDT {quote.fare}</strong>
                <span>
                  ~{quote.roadKm} km · {quote.mins} min
                </span>
              </div>
              <Link className="rd-button rd-bright" href={href}>
                {t("Book this route", "এই রুট বুক করুন")}{" "}
                <ArrowRight size={16} />
              </Link>
            </>
          ) : (
            <p className="rd-est-warn">
              {t(
                "Select two different hubs to calculate your fare.",
                "ভাড়া হিসাব করতে দুটি আলাদা এলাকা নির্বাচন করুন।",
              )}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
