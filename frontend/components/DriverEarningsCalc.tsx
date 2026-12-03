"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

const RATES = {
  bike: { label: "Motorbike", perHour: 240 },
  cng: { label: "CNG Auto", perHour: 310 },
  car: { label: "Sedan Car", perHour: 460 },
  premier: { label: "Premier Sedan", perHour: 620 },
} as const;

type VehicleKey = keyof typeof RATES;

export default function DriverEarningsCalc() {
  const [vehicle, setVehicle] = useState<VehicleKey>("car");
  const [hours, setHours] = useState(8);
  const [days, setDays] = useState(5);

  const weekly = RATES[vehicle].perHour * hours * days;
  const monthly = Math.round(weekly * 4.3);

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      maximumFractionDigits: 0,
    }).format(n);

  return (
    <div className="rd-card rd-card-white" style={{ gap: 20 }}>
      <span className="rd-tag">Earnings estimator</span>
      <h3>Estimate your Dhaka driving income</h3>
      <div className="rd-pills">
        {(Object.keys(RATES) as VehicleKey[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`rd-pill-btn ${vehicle === key ? "rd-pill-active" : ""}`}
            onClick={() => setVehicle(key)}
          >
            {RATES[key].label}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        <label style={{ display: "grid", gap: 6, fontWeight: 600, fontSize: "0.92rem" }}>
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Hours online per day</span>
            <strong>{hours} hrs</strong>
          </span>
          <input
            className="rd-range"
            type="range"
            min={2}
            max={12}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          />
        </label>

        <label style={{ display: "grid", gap: 6, fontWeight: 600, fontSize: "0.92rem" }}>
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Days per week</span>
            <strong>{days} days</strong>
          </span>
          <input
            className="rd-range"
            type="range"
            min={1}
            max={7}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          />
        </label>
      </div>

      <div className="rd-grid-2">
        <div className="rd-metric">
          <span>Estimated weekly</span>
          <strong>{fmt(weekly)}</strong>
        </div>
        <div className="rd-metric">
          <span>Estimated monthly</span>
          <strong>{fmt(monthly)}</strong>
        </div>
      </div>

      <p style={{ fontSize: "0.84rem" }}>
        Estimates reflect gross completed fares across peak and off-peak Dhaka
        zones. Actual earnings vary by demand, route distance, and ratings.
      </p>

      <div>
        <Link className="rd-button rd-bright" href="/register">
          Apply as a driver <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
