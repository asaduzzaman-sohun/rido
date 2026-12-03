import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bike,
  Briefcase,
  Car,
  CheckCircle2,
  Clock,
  Package,
  Plane,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Explore Rido Bike, CNG, Car, Premier, Airport Transfer, Hourly Rental, Parcel, and Corporate rides across Dhaka.",
};

const SERVICE_CATALOG = [
  {
    icon: Bike,
    tag: "Fastest in traffic",
    title: "Rido Bike",
    price: "From BDT 30 base + BDT 12/km",
    desc: "Beat rush-hour bottlenecks across Dhanmondi, Farmgate, Motijheel, and Mirpur with helmet-equipped verified riders.",
    bullets: ["1 passenger", "Helmet provided", "Ideal for 2–10 km commutes"],
  },
  {
    icon: Car,
    tag: "Most popular",
    title: "Rido Car",
    price: "From BDT 65 base + BDT 18/km",
    desc: "Air-conditioned everyday sedans with upfront locked BDT quotes, live GPS tracking, and two-way verified ratings.",
    bullets: ["Up to 4 passengers", "AC sedans", "Cash, Card, or Wallet"],
  },
  {
    icon: Car,
    tag: "Executive comfort",
    title: "Rido Premier",
    price: "From BDT 110 base + BDT 26/km",
    desc: "Top-rated drivers (4.8★+) in newer spacious sedans for client meetings, evenings out, and VIP pickups.",
    bullets: ["4.8★+ rated drivers", "Spacious newer sedans", "Priority dispatch"],
  },
  {
    icon: Plane,
    tag: "24/7 airport",
    title: "Airport Transfer",
    price: "Upfront zone fares to DAC",
    desc: "Dependable rides to and from Hazrat Shahjalal International Airport with roomy trunks for luggage.",
    bullets: ["Early morning & late night", "Luggage-friendly vehicles", "Live ETA sharing"],
  },
  {
    icon: Clock,
    tag: "Multi-stop",
    title: "Hourly Rental",
    price: "Flexible 2h / 4h / 8h packages",
    desc: "Keep your driver on standby while you run errands, visit multiple client offices, or attend family events.",
    bullets: ["Unlimited stops in city", "Wait-time included", "Dedicated driver"],
  },
  {
    icon: Package,
    tag: "Express delivery",
    title: "Same-Day Parcel",
    price: "Fast intra-city couriers",
    desc: "Send contracts, keys, gifts, or small business orders anywhere in Dhaka with real-time pickup and drop-off status.",
    bullets: ["Door-to-door handover", "Timestamped timeline", "Verified couriers"],
  },
];

export default function ServicesPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Rido Services</span>
        <h1>
          Every ride Dhaka <em>needs</em>.
        </h1>
        <p>
          Whether you’re racing across town on a motorbike, heading to Dhaka
          Airport with luggage, or managing team travel, Rido has a dedicated
          option with upfront BDT pricing.
        </p>
      </header>

      <section className="rd-grid" style={{ marginBottom: 48 }}>
        {SERVICE_CATALOG.map(({ icon: Icon, tag, title, price, desc, bullets }) => (
          <article key={title} className="rd-card rd-card-white">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="rd-icon">
                <Icon size={20} />
              </span>
              <span className="rd-tag">{tag}</span>
            </div>
            <h3>{title}</h3>
            <strong style={{ fontSize: "0.92rem", color: "var(--rd-emerald)" }}>
              {price}
            </strong>
            <p>{desc}</p>
            <ul className="rd-checklist" style={{ marginTop: 4 }}>
              {bullets.map((b) => (
                <li key={b} style={{ fontSize: "0.88rem" }}>
                  <CheckCircle2 size={16} style={{ color: "var(--rd-emerald)", flexShrink: 0, marginTop: 2 }} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="rd-driver-panel" style={{ marginBottom: 32 }}>
        <div>
          <span className="rd-tag" style={{ background: "#113b3018", color: "#113b30", borderColor: "#113b3026" }}>
            <Briefcase size={14} /> Rido for Business
          </span>
          <h2 style={{ marginTop: 10 }}>Simplify team commuting & expensing.</h2>
          <p>
            Give employees reliable rides with one-click CSV ride exports, clear
            trip timelines, and admin oversight.
          </p>
        </div>
        <div className="rd-actions" style={{ marginTop: 0 }}>
          <Link className="rd-button" href="/contact">
            Talk to our team <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
}
