"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";

const FAQS = [
  {
    cat: "Booking & Fares",
    q: "How are Rido fares calculated?",
    a: "When pickup and destination coordinates are provided, Rido Car uses a BDT 65 base fare plus BDT 18/km with a 1.25× urban road allowance. Address-only city trips use a flat BDT 150 fare. Your quote locks on booking.",
  },
  {
    cat: "Booking & Fares",
    q: "Can I hold more than one active ride at a time?",
    a: "No. To keep dispatch fair and reliable, each rider can hold one active booking and each online driver can accept one active ride at a time.",
  },
  {
    cat: "Booking & Fares",
    q: "What happens if no driver accepts immediately?",
    a: "Your request stays open in the nearby dispatch queue until an approved online driver accepts it, or until you choose to cancel.",
  },
  {
    cat: "Booking & Fares",
    q: "Can I cancel a ride after requesting?",
    a: "Yes. Riders can cancel any ride while its status is 'Requested'. Once a driver accepts, only the assigned driver can cancel before pickup.",
  },
  {
    cat: "Safety",
    q: "How does the SOS emergency panel work?",
    a: "During any active ride, a floating SOS button appears on your dashboard. Opening it gives one-tap access to National Emergency 999 and your saved emergency contact.",
  },
  {
    cat: "Safety",
    q: "Are Rido drivers verified?",
    a: "Yes. Every newly registered driver starts in 'pending' status and cannot go online until an administrator reviews and approves their account.",
  },
  {
    cat: "Safety",
    q: "How do two-way ratings work?",
    a: "After a ride is marked completed, both the rider and the driver can submit a 1–5 star rating and optional review from the Trip Details page. Duplicate ratings are blocked automatically.",
  },
  {
    cat: "Drivers",
    q: "How do I receive nearby ride offers first?",
    a: "From your Driver Workspace, click 'Use my GPS location' or pick your current Dhaka area. Incoming requests are automatically sorted closest-first with distance (km) and ETA.",
  },
  {
    cat: "Drivers",
    q: "What happens if I decline a ride offer?",
    a: "Declining removes that offer from your incoming queue while leaving it open for other nearby online drivers.",
  },
  {
    cat: "Drivers",
    q: "How are my driver earnings tracked?",
    a: "The Earnings tab summarizes today’s, 7-day, 30-day, and lifetime gross completed fares in BDT using Asia/Dhaka calendar days.",
  },
  {
    cat: "Account & Payments",
    q: "Which payment methods are supported?",
    a: "You can select Cash, Card, or Wallet when booking. Your chosen payment method is saved directly on the trip receipt.",
  },
  {
    cat: "Account & Payments",
    q: "What happens when I change my password?",
    a: "Changing your password immediately issues a fresh session token and invalidates all earlier JWT sessions on other devices.",
  },
];

const CATEGORIES = [
  "All",
  "Booking & Fares",
  "Safety",
  "Drivers",
  "Account & Payments",
];

export default function FaqPage() {
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");

  const qLower = query.trim().toLowerCase();
  const filtered = FAQS.filter((item) => {
    const matchCat = cat === "All" || item.cat === cat;
    const matchQuery =
      !qLower ||
      item.q.toLowerCase().includes(qLower) ||
      item.a.toLowerCase().includes(qLower);
    return matchCat && matchQuery;
  });

  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Help Center</span>
        <h1>
          Answers, <em>fast</em>.
        </h1>
        <p>
          Search common questions about Dhaka fares, geo-based matching, driver
          approval, safety tools, and account security.
        </p>
      </header>

      <div className="rd-narrow" style={{ marginBottom: 24 }}>
        <label className="rd-field" style={{ marginBottom: 0 }}>
          <span>Search Help Center</span>
          <div style={{ position: "relative" }}>
            <input
              type="search"
              placeholder="Try 'fare', 'SOS', 'driver', 'cancel'…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ paddingLeft: 40 }}
            />
            <Search
              size={18}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--rd-muted)",
              }}
            />
          </div>
        </label>
      </div>

      <div className="rd-pills">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className={`rd-pill-btn ${cat === c ? "rd-pill-active" : ""}`}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <section className="rd-faq rd-narrow" style={{ marginBottom: 48 }}>
        {filtered.length === 0 ? (
          <p>No matching questions found. Try another keyword or contact our team.</p>
        ) : (
          filtered.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))
        )}
      </section>

      <section className="rd-help" style={{ marginBottom: 0 }}>
        <h2>Still need a hand?</h2>
        <p>Our Dhaka support desk responds quickly to rider, driver, and account questions.</p>
        <Link className="rd-button rd-bright" href="/contact">
          Contact support <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
