import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Navigation,
  ShieldCheck,
} from "lucide-react";
import DriverEarningsCalc from "@/components/DriverEarningsCalc";

export const metadata: Metadata = {
  title: "Drive with Rido",
  description:
    "Drive on your own schedule in Dhaka. Calculate weekly earnings, review requirements, and apply to become a verified Rido driver.",
};

const BENEFITS = [
  {
    icon: Clock,
    title: "Total schedule freedom",
    desc: "Go online or offline with a single toggle from your driver workspace — drive mornings, evenings, or weekends.",
  },
  {
    icon: Navigation,
    title: "Nearest pickups first",
    desc: "Share your GPS location or Dhaka hub to receive nearby trip requests sorted by shortest distance and ETA.",
  },
  {
    icon: BarChart3,
    title: "Clear daily & monthly earnings",
    desc: "Track today’s, 7-day, 30-day, and lifetime BDT earnings with daily bar charts calculated in Asia/Dhaka time.",
  },
  {
    icon: ShieldCheck,
    title: "Two-way rating protection",
    desc: "Rate riders after completed trips and rely on admin oversight if a trip ever needs support.",
  },
];

const REQUIREMENTS = [
  "Valid Bangladesh Driving License and National ID (NID)",
  "Clean, roadworthy motorbike, CNG, or sedan with valid fitness/registration",
  "Active smartphone with GPS and mobile data",
  "Short administrator review before your driver account goes active",
];

export default function DrivePage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Driver Partner Program</span>
        <h1>
          Drive Dhaka. <em>Earn on your terms.</em>
        </h1>
        <p>
          Join approved Rido drivers across Gulshan, Banani, Dhanmondi, Uttara,
          and Mirpur. Accept the requests you want, skip the ones you don’t, and
          see every taka earned.
        </p>
      </header>

      <section className="rd-split-banner" style={{ marginBottom: 48 }}>
        <DriverEarningsCalc />
        <div style={{ display: "grid", gap: 20 }}>
          <figure className="rd-media-frame">
            <img
              src="/images/rido-driver.jpg"
              alt="Smiling Rido driver standing beside a silver sedan in Gulshan, Dhaka"
            />
          </figure>
          <div className="rd-card rd-card-white">
            <h3>What you need to start</h3>
            <ul className="rd-checklist">
              {REQUIREMENTS.map((req) => (
                <li key={req}>
                  <CheckCircle2 size={18} style={{ color: "var(--rd-emerald)", flexShrink: 0, marginTop: 2 }} />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>Why drivers choose Rido</h2>
        </div>
        <div className="rd-grid-2">
          {BENEFITS.map(({ icon: Icon, title, desc }) => (
            <article key={title} className="rd-card rd-card-white">
              <span className="rd-icon">
                <Icon size={20} />
              </span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rd-driver-panel" style={{ marginTop: 24 }}>
        <div>
          <h2>Ready to start driving?</h2>
          <p>
            Register as a driver in under a minute. Once approved by our admin
            team, you can go online immediately.
          </p>
        </div>
        <Link className="rd-button" href="/register">
          Create driver account <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
