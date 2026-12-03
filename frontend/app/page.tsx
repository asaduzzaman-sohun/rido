"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bike,
  Briefcase,
  Car,
  Clock,
  MapPin,
  Navigation,
  Package,
  Plane,
  ShieldCheck,
  Star,
} from "lucide-react";
import QuickFareWidget from "@/components/QuickFareWidget";
import { useUi } from "@/lib/UiContext";

const METRICS = [
  ["< 4 min", "Avg. nearby driver ETA", "গড় ড্রাইভার পৌঁছানোর সময়"],
  ["4.9 ★", "Two-way verified ratings", "উভয় পক্ষের ভেরিফায়েড রেটিং"],
  ["BDT 65", "Transparent car base fare", "স্বচ্ছ বেস ভাড়া"],
  ["24/7", "Live GPS & SOS safety", "লাইভ GPS ও SOS নিরাপত্তা"],
];

const HOW_IT_WORKS = [
  {
    icon: MapPin,
    step: "01",
    title: "Set pickup & destination",
    desc: "Pick a Dhaka hub or enter any address. See live nearby drivers and your locked BDT fare instantly.",
  },
  {
    icon: Navigation,
    step: "02",
    title: "Matched with closest driver",
    desc: "Geo-based dispatch prioritizes approved, online drivers closest to your pickup point.",
  },
  {
    icon: Car,
    step: "03",
    title: "Track every step live",
    desc: "Watch your driver arrive on the map with a step-by-step trip tracker and one-tap SOS safety.",
  },
  {
    icon: Star,
    step: "04",
    title: "Pay & rate both ways",
    desc: "Pay by Cash, Card, or Wallet, review your complete timeline, and leave a verified rating.",
  },
];

const SERVICES = [
  {
    icon: Bike,
    title: "Rido Bike",
    desc: "Beat Dhaka traffic on quick solo commutes starting at BDT 30.",
  },
  {
    icon: Car,
    title: "Rido Car",
    desc: "Air-conditioned everyday sedans with upfront BDT 65 base fare.",
  },
  {
    icon: Plane,
    title: "Airport Transfer",
    desc: "Reliable pickups to and from Hazrat Shahjalal International Airport.",
  },
  {
    icon: Clock,
    title: "Hourly Rental",
    desc: "Keep a dedicated driver for multi-stop meetings or family errands.",
  },
  {
    icon: Package,
    title: "Same-Day Parcel",
    desc: "Send documents and packages across Dhaka with live tracking.",
  },
  {
    icon: Briefcase,
    title: "Rido for Business",
    desc: "Centralized team rides, CSV trip exports, and monthly reporting.",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "I see the exact fare and how close my driver is before I even confirm. Morning commutes from Dhanmondi to Gulshan feel effortless now.",
    name: "Nusrat Jahan",
    meta: "Daily Rider · Dhanmondi → Gulshan",
    rating: "★★★★★",
  },
  {
    quote:
      "Geo-based dispatch sends me nearby pickups first, so I waste far less fuel driving empty. My daily and weekly earnings are always clear.",
    name: "Kamrul Hasan",
    meta: "Verified Driver · 340+ trips",
    rating: "★★★★★",
  },
  {
    quote:
      "Having my emergency contact one tap away on the active ride screen gives my family peace of mind during late airport pickups.",
    name: "Tanvir Ahmed",
    meta: "Rider · Banani → Airport",
    rating: "★★★★★",
  },
];

const HOME_FAQS = [
  {
    q: "How is my Rido fare calculated?",
    a: "GPS routes use a transparent base fare plus per-kilometer distance rate (1.25x road allowance). Address-only bookings use a flat BDT 150 city fare. The quote locks in before you confirm.",
  },
  {
    q: "How does nearby driver matching work?",
    a: "When online drivers share their GPS location, Rido matches your pickup coordinates with the closest available approved drivers and displays estimated arrival time.",
  },
  {
    q: "Can I cancel a ride after requesting?",
    a: "Yes. Riders can cancel any requested ride before a driver accepts, and assigned drivers can cancel before pickup if an issue arises.",
  },
  {
    q: "How do drivers get approved on Rido?",
    a: "New driver accounts start in pending review. Once an administrator verifies your details and approves your account, you can go online immediately.",
  },
];

export default function Home() {
  const { lang, t } = useUi();

  return (
    <main className="rd-home">
      <section className="rd-hero">
        <div className="rd-hero-copy">
          <div className="rd-city">
            <span /> {t("Dhaka, Bangladesh · Live now", "ঢাকা, বাংলাদেশ · এখন চালু")}
          </div>
          <h1>
            {t("Your city.", "আপনার শহর।")}
            <br />
            <em>{t("Your ride.", "আপনার রাইড।")}</em>
          </h1>
          <p>
            {t(
              "From a morning pickup in Dhanmondi to a late airport drop-off, book rides with upfront BDT fares, nearby GPS matching, and verified drivers.",
              "ধানমন্ডির সকালের অফিস হোক বা রাতের এয়ারপোর্ট ড্রপ — নির্দিষ্ট BDT ভাড়া, কাছাকাছি GPS ম্যাচিং ও ভেরিফায়েড ড্রাইভার নিয়ে নিশ্চিন্তে যাতায়াত করুন।",
            )}
          </p>
          <div className="rd-actions">
            <Link className="rd-button rd-bright" href="/dashboard">
              {t("Book a ride", "রাইড বুক করুন")} <ArrowRight size={16} />
            </Link>
            <Link className="rd-button rd-outline" href="/drive">
              {t("Drive with Rido", "ড্রাইভার হোন")}
            </Link>
          </div>
        </div>

        <figure className="rd-hero-image">
          <img
            src="/images/dhaka-ride.jpg"
            alt="A silver sedan on a sunlit, tree-lined street in Dhaka"
            fetchPriority="high"
          />
          <figcaption>
            <span className="rd-route-icon">
              <Navigation size={20} />
            </span>
            <span>
              <small>Live city route · ~18 min · BDT 195</small>
              Dhanmondi 27 → Gulshan 1
            </span>
          </figcaption>
        </figure>
      </section>

      <QuickFareWidget />
      <section className="rd-metrics" aria-label="Platform highlights">
        {METRICS.map(([value, en, bn]) => (
          <div key={en} className="rd-metric">
            <strong>{value}</strong>
            <span>{lang === "bn" ? bn : en}</span>
          </div>
        ))}
      </section>



      <section className="rd-section">
        <div className="rd-section-head">
          <div>
            <span className="rd-tag">{t("How it works", "কিভাবে কাজ করে")}</span>
            <h2 style={{ marginTop: 10 }}>
              {t("From request to arrival in four steps.", "চারটি সহজ ধাপে আপনার গন্তব্যে।")}
            </h2>
          </div>
          <Link className="rd-textlink" href="/features">
            {t("Explore platform features", "সব ফিচার দেখুন")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="rd-grid-4">
          {HOW_IT_WORKS.map(({ icon: Icon, step, title, desc }) => (
            <article key={step} className="rd-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="rd-icon">
                  <Icon size={20} />
                </span>
                <span style={{ fontWeight: 800, color: "var(--rd-muted)", fontSize: "0.85rem" }}>
                  {step}
                </span>
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-section-head">
          <div>
            <span className="rd-tag">{t("Services", "সার্ভিসসমূহ")}</span>
            <h2 style={{ marginTop: 10 }}>
              {t("Every way Dhaka moves.", "ঢাকার প্রতিদিনের প্রতিটি যাতায়াতের জন্য।")}
            </h2>
            <p>
              {t(
                "Choose the vehicle and service that fits your schedule, budget, and group size.",
                "আপনার সময়, বাজেট ও প্রয়োজন অনুযায়ী সঠিক রাইড বেছে নিন।",
              )}
            </p>
          </div>
          <Link className="rd-textlink" href="/services">
            {t("Compare all services", "সব সার্ভিস তুলনা করুন")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="rd-grid">
          {SERVICES.map(({ icon: Icon, title, desc }) => (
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
        <div className="rd-split-banner">
          <figure className="rd-media-frame">
            <img
              src="/images/rido-driver.jpg"
              alt="A verified Rido driver smiling beside a clean silver sedan in Gulshan, Dhaka"
            />
          </figure>
          <div style={{ display: "grid", gap: 16 }}>
            <span className="rd-tag">{t("Drive & earn", "ড্রাইভ করে আয় করুন")}</span>
            <h2>{t("Take the driver’s seat on your own schedule.", "নিজের সময়মতো ড্রাইভ করুন, স্বচ্ছ আয় করুন।")}</h2>
            <p style={{ color: "var(--rd-muted)", lineHeight: 1.65, margin: 0 }}>
              Go online whenever you’re ready, receive nearest pickup offers
              first through geo-matching, and track daily, weekly, and monthly
              BDT earnings in real time.
            </p>
            <div className="rd-actions" style={{ marginTop: 6 }}>
              <Link className="rd-button rd-bright" href="/drive">
                {t("Calculate earnings", "আয়ের হিসাব দেখুন")} <ArrowRight size={16} />
              </Link>
              <Link className="rd-textlink" href="/register">
                {t("Register as driver", "ড্রাইভার রেজিস্ট্রেশন")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-split-banner">
          <div style={{ display: "grid", gap: 16 }}>
            <span className="rd-tag">
              <ShieldCheck size={14} /> {t("Safety first", "নিরাপত্তাই প্রথম")}
            </span>
            <h2>{t("Built for peace of mind on every trip.", "প্রতিটি ট্রিপে বাড়তি নিরাপত্তার নিশ্চয়তা।")}</h2>
            <p style={{ color: "var(--rd-muted)", lineHeight: 1.65, margin: 0 }}>
              Every driver is admin-verified before going online. Active rides
              include live GPS tracking, a one-tap SOS panel linked to your
              emergency contact, and a timestamped trip timeline.
            </p>
            <div className="rd-actions" style={{ marginTop: 6 }}>
              <Link className="rd-button" href="/safety">
                {t("Visit Safety Center", "সেফটি সেন্টার দেখুন")} <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          <figure className="rd-media-frame">
            <img
              src="/images/rido-safety.jpg"
              alt="A passenger viewing live GPS route progress on a smartphone inside a Rido car in Dhaka"
            />
          </figure>
        </div>
      </section>

      <section className="rd-section" aria-labelledby="rd-stories-heading">
        <div className="rd-section-head">
          <div>
            <span className="rd-tag">{t("Community", "কমিউনিটি")}</span>
            <h2 id="rd-stories-heading" style={{ marginTop: 10 }}>
              {t("Trusted across Dhaka.", "ঢাকা জুড়ে সবার আস্থা।")}
            </h2>
          </div>
          <Link className="rd-textlink" href="/cities">
            {t("See coverage zones", "কভারেজ এলাকা দেখুন")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="rd-grid">
          {TESTIMONIALS.map((item) => (
            <article key={item.name} className="rd-quote-card">
              <span className="rd-stars" aria-label="5 out of 5 stars">
                {item.rating}
              </span>
              <p>“{item.quote}”</p>
              <footer>
                <strong>{item.name}</strong>
                <small>{item.meta}</small>
              </footer>
            </article>
          ))}
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-section-head">
          <div>
            <span className="rd-tag">FAQ</span>
            <h2 style={{ marginTop: 10 }}>
              {t("Common questions, clear answers.", "সাধারণ প্রশ্ন ও উত্তর।")}
            </h2>
          </div>
          <Link className="rd-textlink" href="/faq">
            {t("Browse full Help Center", "সব প্রশ্ন দেখুন")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="rd-faq" style={{ maxWidth: 820 }}>
          {HOME_FAQS.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="rd-driver-panel" style={{ marginBottom: 40 }}>
        <div>
          <h2>{t("Ready for a better ride across Dhaka?", "ঢাকায় আরও ভালো রাইডের জন্য প্রস্তুত?")}</h2>
          <p>
            {t(
              "Create your free account in 30 seconds — book as a rider or apply to drive with Rido.",
              "মাত্র ৩০ সেকেন্ডে ফ্রি অ্যাকাউন্ট খুলুন — রাইডার হিসেবে বুক করুন অথবা ড্রাইভার হিসেবে যুক্ত হোন।",
            )}
          </p>
        </div>
        <div className="rd-actions" style={{ marginTop: 0 }}>
          <Link className="rd-button" href="/register">
            {t("Get started free", "শুরু করুন")} <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
}
