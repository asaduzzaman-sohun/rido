"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, MapPin, Navigation } from "lucide-react";

const ZONES = [
  { name: "Gulshan 1 & 2", region: "Dhaka North", eta: "2–4 min", status: "Live" },
  { name: "Banani 11 & DOHS", region: "Dhaka North", eta: "2–4 min", status: "Live" },
  { name: "Baridhara & Bashundhara R/A", region: "Dhaka North", eta: "3–5 min", status: "Live" },
  { name: "Uttara Sectors 1–14", region: "Dhaka North", eta: "3–6 min", status: "Live" },
  { name: "Hazrat Shahjalal Airport (DAC)", region: "Airport", eta: "3–5 min", status: "Live" },
  { name: "Dhanmondi 1–27", region: "Dhaka Central", eta: "2–4 min", status: "Live" },
  { name: "Farmgate & Karwan Bazar", region: "Dhaka Central", eta: "2–4 min", status: "Live" },
  { name: "Mohakhali & Niketan", region: "Dhaka Central", eta: "3–5 min", status: "Live" },
  { name: "Mirpur 1, 10, 11 & Pallabi", region: "Dhaka North", eta: "4–6 min", status: "Live" },
  { name: "Dhaka University & Shahbagh", region: "Dhaka South", eta: "3–5 min", status: "Live" },
  { name: "Motijheel & Paltan", region: "Dhaka South", eta: "3–6 min", status: "Live" },
  { name: "Baily Road & Eskaton", region: "Dhaka South", eta: "3–5 min", status: "Live" },
  { name: "Chattogram Metro", region: "Expanding", eta: "Coming soon", status: "Waitlist" },
  { name: "Sylhet City", region: "Expanding", eta: "Coming soon", status: "Waitlist" },
];

const REGIONS = ["All", "Dhaka North", "Dhaka Central", "Dhaka South", "Airport", "Expanding"];

export default function CitiesPage() {
  const [region, setRegion] = useState("All");
  const filtered =
    region === "All" ? ZONES : ZONES.filter((z) => z.region === region);

  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Coverage & Zones</span>
        <h1>
          Across <em>Dhaka</em>, and growing.
        </h1>
        <p>
          Rido operates 24/7 across major Dhaka residential, business,
          university, and airport hubs — with Chattogram and Sylhet next on our
          expansion roadmap.
        </p>
      </header>

      <div className="rd-split-banner" style={{ marginBottom: 48 }}>
        <figure className="rd-media-frame">
          <img
            src="/images/rido-city-night.jpg"
            alt="Twilight view of Hatirjheel illuminated bridge and Dhaka skyline"
          />
        </figure>
        <div style={{ display: "grid", gap: 16 }}>
          <span className="rd-tag">
            <Navigation size={14} /> Geo-matched dispatch
          </span>
          <h2>Faster pickups where you actually are.</h2>
          <p style={{ color: "var(--rd-muted)", lineHeight: 1.65, margin: 0 }}>
            Our MongoDB 2dsphere geo-matching engine connects your pickup pin
            with online drivers within your zone, showing live driver counts and
            estimated minutes before you request.
          </p>
          <div className="rd-actions" style={{ marginTop: 4 }}>
            <Link className="rd-button rd-bright" href="/dashboard">
              Check nearby drivers <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>Active neighborhoods & hubs</h2>
        </div>
        <div className="rd-pills">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              className={`rd-pill-btn ${region === r ? "rd-pill-active" : ""}`}
              onClick={() => setRegion(r)}
            >
              {r}
            </button>
          ))}
        </div>
        <div className="rd-grid">
          {filtered.map((z) => (
            <article key={z.name} className="rd-card rd-card-white">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="rd-tag">{z.region}</span>
                <strong
                  style={{
                    fontSize: "0.82rem",
                    color: z.status === "Live" ? "var(--rd-emerald)" : "var(--rd-muted)",
                  }}
                >
                  ● {z.status}
                </strong>
              </div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <MapPin size={18} style={{ color: "var(--rd-emerald)", flexShrink: 0 }} />
                {z.name}
              </h3>
              <p>Typical pickup ETA: {z.eta}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
