import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";
import QuickFareWidget from "@/components/QuickFareWidget";

export const metadata: Metadata = {
  title: "Pricing & Fares",
  description:
    "Transparent BDT fare breakdown for Rido Bike, CNG, Car, and Premier rides in Dhaka with instant fare calculator.",
};

const TIERS = [
  {
    name: "Rido Bike",
    base: "BDT 30",
    perKm: "BDT 12 / km",
    minFare: "BDT 50",
    wait: "BDT 2 / min",
    cancel: "Free before accept",
  },
  {
    name: "Rido CNG",
    base: "BDT 45",
    perKm: "BDT 14 / km",
    minFare: "BDT 80",
    wait: "BDT 3 / min",
    cancel: "Free before accept",
  },
  {
    name: "Rido Car (Standard)",
    base: "BDT 65",
    perKm: "BDT 18 / km",
    minFare: "BDT 120",
    wait: "BDT 4 / min",
    cancel: "Free before accept",
  },
  {
    name: "Rido Premier",
    base: "BDT 110",
    perKm: "BDT 26 / km",
    minFare: "BDT 200",
    wait: "BDT 5 / min",
    cancel: "Free before accept",
  },
];

export default function PricingPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Transparent BDT Pricing</span>
        <h1>
          No surprises. <em>Ever.</em>
        </h1>
        <p>
          Every Rido quote is calculated upfront in Bangladeshi Taka (BDT) and
          locked on booking — so Dhaka traffic never turns a fair trip into a
          guessing game.
        </p>
      </header>

      <QuickFareWidget />

      <section className="rd-section">
        <div className="rd-section-head">
          <div>
            <h2>Fare breakdown by vehicle</h2>
            <p>
              GPS bookings apply a 1.25× urban road allowance to straight-line
              distance. Address-only city bookings use a flat BDT 150 rate.
            </p>
          </div>
        </div>
        <div className="rd-table-wrap">
          <table className="rd-table">
            <thead>
              <tr>
                <th>Vehicle tier</th>
                <th>Base fare</th>
                <th>Distance rate</th>
                <th>Minimum fare</th>
                <th>Waiting</th>
                <th>Cancellation</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((row) => (
                <tr key={row.name}>
                  <td>
                    <strong>{row.name}</strong>
                  </td>
                  <td>{row.base}</td>
                  <td>{row.perKm}</td>
                  <td>{row.minFare}</td>
                  <td>{row.wait}</td>
                  <td>{row.cancel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-grid-2">
          <article className="rd-card rd-card-white">
            <span className="rd-icon">
              <CheckCircle2 size={20} />
            </span>
            <h3>Locked upfront quotes</h3>
            <p>
              When you confirm a ride on Rido, your estimated fare is stored
              directly on the trip record. You can pay with Cash, Card, or
              Wallet at the end of the ride.
            </p>
          </article>
          <article className="rd-card rd-card-white">
            <span className="rd-icon">
              <Info size={20} />
            </span>
            <h3>Peak hours & cancellation policy</h3>
            <p>
              Riders can cancel any requested ride free of charge before a
              driver accepts. Read our full{" "}
              <Link href="/legal/refund" style={{ color: "var(--rd-emerald)", fontWeight: 600 }}>
                Cancellation & Refund Policy
              </Link>{" "}
              for details.
            </p>
          </article>
        </div>
      </section>

      <section className="rd-help" style={{ marginBottom: 0 }}>
        <h2>Ready to book your next trip?</h2>
        <p>Sign in or create your rider account to request a ride in seconds.</p>
        <Link className="rd-button rd-bright" href="/dashboard">
          Open booking dashboard <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
