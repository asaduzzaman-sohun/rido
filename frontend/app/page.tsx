"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import QuickFareWidget from "@/components/QuickFareWidget";
import { useUi } from "@/lib/UiContext";

const METRICS = [
  ["< 4 min", "Avg. nearby pickup", "গড় পিকআপ সময়"],
  ["BDT 65", "Standard car base fare", "কার বেস ভাড়া"],
  ["4.9 / 5", "Two-way verified ratings", "উভয় পক্ষের রেটিং"],
  ["24/7", "Live GPS & 999 SOS", "লাইভ GPS ও ৯৯৯ SOS"],
];

const STEPS = [
  {
    num: "01",
    enTitle: "Enter pickup & destination",
    bnTitle: "পিকআপ ও গন্তব্য ঠিক করুন",
    enDesc:
      "Search any Dhaka address or drop a pin on the map to see nearby online drivers and your locked BDT fare.",
    bnDesc:
      "ঢাকার যেকোনো ঠিকানা লিখুন বা ম্যাপে পিন বসান — কাছাকাছি ড্রাইভার ও নির্দিষ্ট BDT ভাড়া সাথে সাথেই দেখা যাবে।",
  },
  {
    num: "02",
    enTitle: "Matched by proximity & tier",
    bnTitle: "দূরত্ব ও গাড়ির ধরন অনুযায়ী ম্যাচিং",
    enDesc:
      "Approved drivers closest to your pickup point receive your request first, matched to your chosen Bike, CNG, Car, or Premier tier.",
    bnDesc:
      "আপনার নির্বাচিত বাইক, সিএনজি, কার বা প্রিমিয়ার টিয়ার অনুযায়ী সবচেয়ে কাছের অনুমোদিত ড্রাইভারের কাছে রিকোয়েস্ট যাবে।",
  },
  {
    num: "03",
    enTitle: "Verify pickup with 4-digit OTP",
    bnTitle: "৪-ডিজিট OTP দিয়ে নিরাপদ পিকআপ",
    enDesc:
      "Share your 4-digit pickup OTP with your driver before starting, track the live route, and keep SOS one tap away.",
    bnDesc:
      "যাত্রা শুরুর আগে ড্রাইভারকে ৪-ডিজিট OTP দিন, ম্যাপে লাইভ রুট দেখুন এবং প্রয়োজনে এক ট্যাপেই SOS ব্যবহার করুন।",
  },
  {
    num: "04",
    enTitle: "Pay & review both ways",
    bnTitle: "ভাড়া পরিশোধ ও দুই দিকের রেটিং",
    enDesc:
      "Pay by Cash, Card, or Wallet, inspect the timestamped ride timeline, and leave a rating for your driver.",
    bnDesc:
      "ক্যাশ, কার্ড বা ওয়ালেটে ভাড়া দিন, ট্রিপের সম্পূর্ণ টাইমলাইন দেখুন এবং ড্রাইভারকে রেটিং দিন।",
  },
];

const TIER_ROWS = [
  { tier: "Rido Bike", seats: "1 seat", base: "BDT 30", perKm: "BDT 12 / km", best: "Solo rush-hour commutes" },
  { tier: "Rido CNG", seats: "3 seats", base: "BDT 45", perKm: "BDT 14 / km", best: "Short neighborhood hops" },
  { tier: "Rido Car", seats: "4 seats · AC", base: "BDT 65", perKm: "BDT 18 / km", best: "Everyday city & office rides" },
  { tier: "Rido Premier", seats: "4 seats · AC+", base: "BDT 110", perKm: "BDT 26 / km", best: "Airport & executive trips" },
];

const HOME_FAQS = [
  {
    enQ: "How is my Rido fare calculated?",
    bnQ: "Rido-র ভাড়া কীভাবে হিসাব করা হয়?",
    enA: "GPS routes use a base fare plus per-kilometer distance rate with a 1.25× urban road allowance. Address-only bookings use a flat BDT 150 city fare and lock on confirmation.",
    bnA: "GPS রুটে বেস ভাড়া এবং প্রতি কিলোমিটার রেট (১.২৫ গুণ সড়ক দূরত্বসহ) যোগ করে ভাড়া নির্ধারিত হয়। শুধু ঠিকানা দিলে ফ্ল্যাট BDT 150 নির্ধারিত থাকে এবং কনফার্ম করলেই ভাড়া লক হয়ে যায়।",
  },
  {
    enQ: "When can I cancel a ride?",
    bnQ: "কখন রাইড বাতিল করা যায়?",
    enA: "Riders can cancel while a ride is Requested or Accepted before pickup. Assigned drivers can also cancel prior to pickup if needed.",
    bnA: "রাইডার পিকআপের আগে Requested বা Accepted অবস্থায় রাইড বাতিল করতে পারেন। ড্রাইভারও পিকআপের আগে প্রয়োজন হলে বাতিল করতে পারেন।",
  },
  {
    enQ: "How are drivers verified on Rido?",
    bnQ: "Rido-তে ড্রাইভাররা কীভাবে ভেরিফাই হন?",
    enA: "Every driver registers in pending status and submits vehicle, plate, license, and NID details for administrator review before going online.",
    bnA: "প্রতিটি ড্রাইভার পেন্ডিং অবস্থায় রেজিস্ট্রেশন করেন এবং গাড়ি, প্লেট, লাইসেন্স ও NID জমা দেওয়ার পর অ্যাডমিন অনুমোদন করলে তবেই অনলাইনে যেতে পারেন।",
  },
];

export default function Home() {
  const { lang, t } = useUi();

  return (
    <main className="rd-home">
      <section className="rd-hero">
        <div className="rd-hero-copy">
          <p className="rd-city">
            {t("Dhaka, Bangladesh", "ঢাকা, বাংলাদেশ")}
          </p>
          <h1>
            {t("Everyday rides across Dhaka, priced upfront.", "ঢাকার প্রতিদিনের যাতায়াত, নির্দিষ্ট ভাড়ায়।")}
          </h1>
          <p>
            {t(
              "See your fare before booking, match with the closest verified driver, and follow every trip from pickup to arrival.",
              "বুক করার আগেই ভাড়া জানুন, কাছাকাছি ভেরিফায়েড ড্রাইভারের সাথে যুক্ত হোন এবং পিকআপ থেকে গন্তব্য পর্যন্ত পুরো যাত্রা ট্র্যাক করুন।",
            )}
          </p>
          <div className="rd-actions">
            <Link className="rd-button rd-bright" href="/dashboard">
              {t("Book a ride", "রাইড বুক করুন")} <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <figure className="rd-hero-image">
          <img
            src="/images/dhaka-ride.jpg"
            alt="A silver sedan driving along a sunlit tree-lined road in Dhaka"
            fetchPriority="high"
          />
        </figure>
      </section>

      <QuickFareWidget />

      <section className="rd-metrics" aria-label="Platform summary">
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
            <h2>
              {t("How a Rido trip works.", "Rido-তে রাইড নেওয়ার চার ধাপ।")}
            </h2>
          </div>
          <Link className="rd-textlink" href="/features">
            {t("Explore platform features", "প্ল্যাটফর্ম ফিচার দেখুন")}{" "}
            <ArrowRight size={15} />
          </Link>
        </div>
        <ol className="rd-ledger">
          {STEPS.map((st) => (
            <li key={st.num}>
              <span className="rd-ledger-num">{st.num}</span>
              <h3>{lang === "bn" ? st.bnTitle : st.enTitle}</h3>
              <p>{lang === "bn" ? st.bnDesc : st.enDesc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rd-section">
        <div className="rd-section-head">
          <div>
            <h2>{t("Ride options & upfront fares.", "গাড়ির ধরন ও ভাড়ার তালিকা।")}</h2>
            <p>
              {t(
                "Compare every vehicle tier available across Dhaka hubs.",
                "ঢাকার সব রুটে ব্যবহৃত গাড়ির ধরন ও বেস ভাড়া তুলনা করুন।",
              )}
            </p>
          </div>
          <Link className="rd-textlink" href="/pricing">
            {t("Full pricing details", "সম্পূর্ণ ভাড়ার বিবরণ")}{" "}
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="rd-table-wrap">
          <table className="rd-table">
            <thead>
              <tr>
                <th>{t("Vehicle", "গাড়ি")}</th>
                <th>{t("Capacity", "আসন")}</th>
                <th>{t("Base fare", "বেস ভাড়া")}</th>
                <th>{t("Per km", "প্রতি কিমি")}</th>
                <th>{t("Best for", "উপযোগী")}</th>
              </tr>
            </thead>
            <tbody>
              {TIER_ROWS.map((row) => (
                <tr key={row.tier}>
                  <td>
                    <strong>{row.tier}</strong>
                  </td>
                  <td>{row.seats}</td>
                  <td>{row.base}</td>
                  <td>{row.perKm}</td>
                  <td>{row.best}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-split-banner">
          <figure className="rd-media-frame">
            <img
              src="/images/rido-driver.jpg"
              alt="A verified Rido driver beside a silver sedan in Gulshan, Dhaka"
            />
          </figure>
          <div style={{ display: "grid", gap: 14 }}>
            <h2>
              {t(
                "Drive on your own schedule.",
                "নিজের সময়মতো ড্রাইভ করুন।",
              )}
            </h2>
            <p style={{ color: "var(--rd-muted)", lineHeight: 1.65, margin: 0 }}>
              {t(
                "Go online when ready, receive nearby trip offers matching your vehicle tier first, and monitor daily and monthly BDT earnings.",
                "সুবিধামতো অনলাইনে আসুন, আপনার গাড়ির ধরন অনুযায়ী কাছাকাছি রিকোয়েস্ট আগে পান এবং দৈনিক ও মাসিক আয় ট্র্যাক করুন।",
              )}
            </p>
            <div className="rd-actions" style={{ marginTop: 4 }}>
              <Link className="rd-button rd-bright" href="/drive">
                {t("Estimate driver earnings", "ড্রাইভারের আয়ের হিসাব দেখুন")}{" "}
                <ArrowRight size={15} />
              </Link>
              <Link className="rd-textlink" href="/register?role=driver">
                {t("Apply to drive", "ড্রাইভার হিসেবে আবেদন করুন")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-split-banner">
          <div style={{ display: "grid", gap: 14 }}>
            <h2>
              {t(
                "Safety built into every ride.",
                "প্রতিটি যাত্রায় নিশ্চিত নিরাপত্তা।",
              )}
            </h2>
            <p style={{ color: "var(--rd-muted)", lineHeight: 1.65, margin: 0 }}>
              {t(
                "Admin-reviewed driver KYC, 4-digit pickup OTP verification, live GPS tracking, and a one-tap SOS panel connected to 999 and your trusted contact.",
                "অ্যাডমিন-ভেরিফায়েড ড্রাইভার KYC, ৪-ডিজিট পিকআপ OTP, লাইভ GPS ট্র্যাকিং এবং ৯৯৯ ও জরুরি কন্টাক্টসহ এক ট্যাপে SOS সুবিধা।",
              )}
            </p>
            <div className="rd-actions" style={{ marginTop: 4 }}>
              <Link className="rd-textlink" href="/safety">
                {t("Read our safety standards", "নিরাপত্তা নীতিমালা পড়ুন")}{" "}
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          <figure className="rd-media-frame">
            <img
              src="/images/rido-safety.jpg"
              alt="Passenger viewing live GPS route inside a car in Dhaka"
            />
          </figure>
        </div>
      </section>

      <section className="rd-section">
        <div className="rd-section-head">
          <h2>{t("Common questions.", "সাধারণ প্রশ্ন।")}</h2>
          <Link className="rd-textlink" href="/faq">
            {t("Visit Help Center", "হেল্প সেন্টারে যান")}{" "}
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="rd-faq" style={{ maxWidth: 740 }}>
          {HOME_FAQS.map((item) => (
            <details key={item.enQ}>
              <summary>{lang === "bn" ? item.bnQ : item.enQ}</summary>
              <p>{lang === "bn" ? item.bnA : item.enA}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="rd-driver-panel" style={{ marginBottom: 44 }}>
        <div>
          <h2>
            {t("Ready to head across Dhaka?", "ঢাকায় যাত্রা শুরু করতে প্রস্তুত?")}
          </h2>
          <p>
            {t(
              "Create a free account to book rides or apply as a verified driver.",
              "রাইড বুক করতে অথবা ড্রাইভার হিসেবে যুক্ত হতে ফ্রি অ্যাকাউন্ট তৈরি করুন।",
            )}
          </p>
        </div>
        <Link className="rd-button rd-bright" href="/register">
          {t("Create free account", "ফ্রি অ্যাকাউন্ট খুলুন")}{" "}
          <ArrowRight size={15} />
        </Link>
      </section>
    </main>
  );
}
