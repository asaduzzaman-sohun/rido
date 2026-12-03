import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, HeartHandshake, ShieldCheck, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "About Rido",
  description:
    "Our mission to make everyday urban mobility across Dhaka transparent, reliable, and safe for both riders and drivers.",
};

const VALUES = [
  {
    icon: Zap,
    title: "Upfront transparency",
    desc: "Fares are shown before booking and locked on confirmation — no hidden surcharges or awkward negotiations.",
  },
  {
    icon: ShieldCheck,
    title: "Safety without shortcuts",
    desc: "Every driver is reviewed before going online, and every active trip carries live GPS and one-tap SOS access.",
  },
  {
    icon: HeartHandshake,
    title: "Fairness for drivers",
    desc: "Proximity matching reduces empty cruising, while clear daily and monthly reporting helps drivers plan their livelihood.",
  },
  {
    icon: Compass,
    title: "Built for Dhaka realities",
    desc: "Designed around Dhaka’s neighborhoods, BDT currency, Asia/Dhaka reporting days, and bilingual EN/BN accessibility.",
  },
];

const MILESTONES = [
  ["2025 Q3", "Core dispatch & real-time Socket.IO architecture built for Dhaka routes."],
  ["2025 Q4", "Role-based rider, driver, and admin dashboards with live MapLibre GPS tracking."],
  ["2026 Q1", "2dsphere geospatial driver matching, two-way ratings, and production API hardening."],
  ["2026 Q2", "Expanding coverage zones across Dhaka with Chattogram & Sylhet on the roadmap."],
];

export default function AboutPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">About Rido</span>
        <h1>
          Built for how <em>Dhaka</em> actually moves.
        </h1>
        <p>
          Rido started with a simple frustration: getting across Dhaka shouldn’t
          mean haggling over fares, wondering how far away your driver is, or
          guessing whether a trip is safe.
        </p>
      </header>

      <div className="rd-split-banner" style={{ marginBottom: 48 }}>
        <figure className="rd-media-frame">
          <img
            src="/images/rido-city-night.jpg"
            alt="Dhaka Hatirjheel illuminated bridge and skyline at twilight"
          />
        </figure>
        <div style={{ display: "grid", gap: 16 }}>
          <h2>Our mission</h2>
          <p style={{ color: "var(--rd-muted)", lineHeight: 1.7, margin: 0 }}>
            We’re building dependable, transparent urban mobility for Bangladesh
            — connecting everyday riders with verified local drivers through
            clean engineering, honest BDT pricing, and mutual accountability.
          </p>
          <div className="rd-grid-2">
            <div className="rd-metric">
              <strong>12+</strong>
              <span>Active Dhaka hubs</span>
            </div>
            <div className="rd-metric">
              <strong>100%</strong>
              <span>Admin-verified drivers</span>
            </div>
          </div>
        </div>
      </div>

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>What guides us</h2>
        </div>
        <div className="rd-grid-2">
          {VALUES.map(({ icon: Icon, title, desc }) => (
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

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>Our journey</h2>
        </div>
        <div className="rd-grid-4">
          {MILESTONES.map(([period, text]) => (
            <article key={period} className="rd-card">
              <span className="rd-tag">{period}</span>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rd-help" style={{ marginBottom: 0 }}>
        <h2>Want to partner or join our team?</h2>
        <p>Reach out for corporate mobility, press inquiries, or driver onboarding support.</p>
        <Link className="rd-button rd-bright" href="/contact">
          Contact Rido <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
