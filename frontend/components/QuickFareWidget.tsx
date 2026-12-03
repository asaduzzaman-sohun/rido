"use client";

import Link from "next/link";
import { useState } from "react";

const DHAKA_HUBS: Record<string, [number, number]> = {
  "Dhanmondi 27, Dhaka": [90.3744, 23.7568],
  "Gulshan 1, Dhaka": [90.4168, 23.7807],
  "Banani 11, Dhaka": [90.4011, 23.7937],
  "Farmgate, Dhaka": [90.3891, 23.7574],
  "Dhaka University, Dhaka": [90.3931, 23.733],
  "Dhaka Airport, Dhaka": [90.4006, 23.8513],
};

function estimateRoute(a: [number, number], b: [number, number]) {
  const [lon1, lat1] = a.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = b.map((v) => (v * Math.PI) / 180);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  const rawKm = 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
  const roadKm = Math.round(rawKm * 1.25 * 10) / 10;
  const fare = Math.round(65 + 18 * 1.25 * rawKm);
  const mins = Math.max(6, Math.round((roadKm / 20) * 60));
  return { roadKm, fare, mins };
}

const HUB_NAMES = Object.keys(DHAKA_HUBS);

export default function QuickFareWidget() {
  const [pickup, setPickup] = useState(HUB_NAMES[0]);
  const [destination, setDestination] = useState(HUB_NAMES[1]);
  const same = pickup === destination;
  const quote = same
    ? null
    : estimateRoute(DHAKA_HUBS[pickup], DHAKA_HUBS[destination]);

  const href = `/dashboard?pickup=${encodeURIComponent(pickup)}&destination=${encodeURIComponent(destination)}`;

  return (
    <section className="rd-estimator" aria-labelledby="rd-est-heading">
      <div className="rd-est-copy">
        <span className="rd-tag">Instant fare preview</span>
        <h2 id="rd-est-heading">Know your fare before you book.</h2>
        <p>
          Pick two Dhaka hubs to preview the exact distance-based BDT fare —
          locked in as soon as you request your ride.
        </p>
      </div>
      <div className="rd-est-box">
        <div className="rd-est-inputs">
          <label className="rd-est-field">
            <span>Pickup</span>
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
            ⇅
          </button>
          <label className="rd-est-field">
            <span>Destination</span>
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
        <div className="rd-est-result">
          {quote ? (
            <>
              <div>
                <small>Estimated fare</small>
                <strong>BDT {quote.fare}</strong>
                <span>
                  ~{quote.roadKm} km · {quote.mins} min
                </span>
              </div>
              <Link className="rd-button rd-bright" href={href}>
                Book this route →
              </Link>
            </>
          ) : (
            <p className="rd-est-warn">
              Select two different hubs to calculate your fare.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
