"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Download,
  Lock,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";

const ROLE_FEATURES = {
  rider: [
    {
      icon: MapPin,
      title: "Upfront fare & nearby driver count",
      desc: "Preview your locked BDT fare and see how many GPS-located drivers are within 10 km before requesting.",
    },
    {
      icon: Activity,
      title: "5-step live ride progress tracker",
      desc: "Follow every stage from Requested → Accepted → Picked up → In transit → Completed with live map updates.",
    },
    {
      icon: ShieldCheck,
      title: "Floating SOS & emergency contact",
      desc: "Keep your trusted contact saved in your profile and access emergency calls right on the active ride screen.",
    },
    {
      icon: Star,
      title: "Ratings, timelines & CSV export",
      desc: "Rate completed trips, review chronological status timestamps, and export filtered ride history to CSV.",
    },
  ],
  driver: [
    {
      icon: Navigation,
      title: "Proximity-sorted incoming requests",
      desc: "Update your GPS location or Dhaka area to see nearest ride offers first with distance (km) and ETA badges.",
    },
    {
      icon: Activity,
      title: "Concurrency-safe accept & status flow",
      desc: "Atomic database guards prevent double-acceptance race conditions and keep your active trip state clean.",
    },
    {
      icon: BarChart3,
      title: "Daily, 7-day, 30-day & lifetime earnings",
      desc: "Inspect gross completed fares with daily trend charts grouped by Asia/Dhaka calendar days.",
    },
    {
      icon: Star,
      title: "Reputation & rider feedback",
      desc: "Build your verified average star rating and review recent passenger comments right inside your profile.",
    },
  ],
  admin: [
    {
      icon: Users,
      title: "Driver approval & account moderation",
      desc: "Search users by name, email, role, or status; approve pending drivers or suspend/block accounts safely.",
    },
    {
      icon: BarChart3,
      title: "Platform analytics & revenue series",
      desc: "Monitor total ride volume, active online drivers, and daily revenue trends in real time.",
    },
    {
      icon: Download,
      title: "Full ride oversight & CSV exports",
      desc: "Filter all platform rides by date range, fare range, status, rider ID, or driver ID and export instantly.",
    },
    {
      icon: Lock,
      title: "Hardened API & observability",
      desc: "Zod validation, rate limiting, structured Pino logs with Request IDs, health/readiness probes, and OpenAPI docs.",
    },
  ],
} as const;

type RoleTab = keyof typeof ROLE_FEATURES;

export default function FeaturesPage() {
  const [tab, setTab] = useState<RoleTab>("rider");

  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Platform Capabilities</span>
        <h1>
          Engineered for <em>real-world</em> trips.
        </h1>
        <p>
          Explore how Rido connects riders, drivers, and operations admins in
          real time with Socket.IO updates, geo-based matching, and strict
          security controls.
        </p>
      </header>

      <div className="rd-pills" role="tablist" aria-label="Feature categories">
        {(
          [
            ["rider", "For Riders"],
            ["driver", "For Drivers"],
            ["admin", "For Admins & Ops"],
          ] as [RoleTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`rd-pill-btn ${tab === key ? "rd-pill-active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="rd-grid-2" style={{ marginBottom: 48 }}>
        {ROLE_FEATURES[tab].map(({ icon: Icon, title, desc }) => (
          <article key={title} className="rd-card rd-card-white">
            <span className="rd-icon">
              <Icon size={20} />
            </span>
            <h3>{title}</h3>
            <p>{desc}</p>
          </article>
        ))}
      </section>

      <section className="rd-help" style={{ marginBottom: 0 }}>
        <h2>See every feature live in your dashboard</h2>
        <p>Sign up as a rider or driver and test the full end-to-end ride workflow.</p>
        <Link className="rd-button rd-bright" href="/register">
          Create free account <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
