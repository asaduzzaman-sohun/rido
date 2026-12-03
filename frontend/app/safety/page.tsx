import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Star,
  UserCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Safety Center",
  description:
    "Learn how Rido keeps riders and drivers safe in Dhaka with verified driver onboarding, live GPS tracking, SOS emergency actions, and two-way ratings.",
};

const PILLARS = [
  {
    icon: UserCheck,
    title: "Admin-verified drivers",
    desc: "Every driver account starts in pending status and requires administrator approval before they can go online or accept a single trip.",
  },
  {
    icon: AlertTriangle,
    title: "One-tap SOS emergency panel",
    desc: "Active rides include a floating SOS control with direct call links to National Emergency 999 and your saved trusted contact.",
  },
  {
    icon: MapPin,
    title: "Live GPS route tracking",
    desc: "Drivers share live GPS coordinates during active trips so you can monitor pickup arrival and in-transit progress on the map.",
  },
  {
    icon: Star,
    title: "Two-way accountability",
    desc: "Both riders and drivers rate each completed trip (1–5 stars + comments). Consistently low-rated or policy-violating accounts can be suspended.",
  },
  {
    icon: ShieldCheck,
    title: "Complete trip audit timeline",
    desc: "Every status transition — requested, accepted, picked up, in transit, completed — is permanently timestamped on the ride record.",
  },
  {
    icon: PhoneCall,
    title: "24/7 Dhaka incident response",
    desc: "Our operations and admin team can inspect active or past trips, review complaints, and immediately restrict accounts when needed.",
  },
];

export default function SafetyPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">
          <ShieldCheck size={14} /> Rido Safety Center
        </span>
        <h1>
          Safety built into <em>every</em> kilometer.
        </h1>
        <p>
          From driver approval before day one to live GPS updates and one-tap
          emergency tools during your trip, safety is a core part of how Rido
          operates across Dhaka.
        </p>
      </header>

      <div className="rd-split-banner" style={{ marginBottom: 48 }}>
        <figure className="rd-media-frame">
          <img
            src="/images/rido-safety.jpg"
            alt="Passenger checking live route map inside a Rido sedan during Dhaka golden hour"
          />
        </figure>
        <div style={{ display: "grid", gap: 16 }}>
          <h2>Before you even step inside.</h2>
          <ul className="rd-checklist">
            <li>
              <CheckCircle2 size={18} style={{ color: "var(--rd-emerald)", flexShrink: 0, marginTop: 2 }} />
              <span>Verify your driver’s name, vehicle details, phone number, and average star rating on the active ride card.</span>
            </li>
            <li>
              <CheckCircle2 size={18} style={{ color: "var(--rd-emerald)", flexShrink: 0, marginTop: 2 }} />
              <span>Save an emergency contact in your Profile & Safety settings so it appears automatically in the SOS drawer.</span>
            </li>
            <li>
              <CheckCircle2 size={18} style={{ color: "var(--rd-emerald)", flexShrink: 0, marginTop: 2 }} />
              <span>Every session is protected with signed JWT tokens, rate limiting, and instant token invalidation on password change.</span>
            </li>
          </ul>
          <div className="rd-actions" style={{ marginTop: 6 }}>
            <Link className="rd-button rd-bright" href="/dashboard?view=profile">
              Set emergency contact <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>Six layers of protection</h2>
        </div>
        <div className="rd-grid">
          {PILLARS.map(({ icon: Icon, title, desc }) => (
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
    </main>
  );
}
