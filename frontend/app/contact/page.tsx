"use client";

import { useState } from "react";
import { Building2, Clock, Mail, PhoneCall, Send } from "lucide-react";
import UiSelect from "@/components/UiSelect";

const CHANNELS = [
  {
    icon: PhoneCall,
    title: "24/7 Rider & Safety Desk",
    detail: "+880 9612-007436",
    note: "Immediate help for active rides and lost items.",
  },
  {
    icon: Mail,
    title: "Email Support",
    detail: "support@rido.app",
    note: "Fare reviews, driver approvals, and partnerships.",
  },
  {
    icon: Building2,
    title: "Dhaka Headquarters",
    detail: "Road 45, Gulshan 1, Dhaka 1212",
    note: "Driver onboarding desk open Sun–Thu.",
  },
  {
    icon: Clock,
    title: "Average Response Time",
    detail: "Under 2 hours",
    note: "Priority triage for safety & active trip tickets.",
  },
];

export default function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Contact & Support</span>
        <h1>
          Talk to the <em>Rido</em> team.
        </h1>
        <p>
          Questions about a trip, driver verification, or corporate accounts?
          Send us a message or reach our Dhaka desk directly.
        </p>
      </header>

      <section className="rd-grid-4" style={{ marginBottom: 40 }}>
        {CHANNELS.map(({ icon: Icon, title, detail, note }) => (
          <article key={title} className="rd-card rd-card-white">
            <span className="rd-icon">
              <Icon size={20} />
            </span>
            <h3>{title}</h3>
            <strong style={{ fontSize: "0.95rem", color: "var(--rd-emerald)" }}>
              {detail}
            </strong>
            <p style={{ fontSize: "0.88rem" }}>{note}</p>
          </article>
        ))}
      </section>

      <section className="rd-narrow">
        <form
          className="rd-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
            e.currentTarget.reset();
          }}
        >
          <h2 style={{ fontSize: "1.5rem", marginBottom: 18 }}>Send a message</h2>
          <label className="rd-field">
            <span>Full name</span>
            <input name="name" required placeholder="Your name" />
          </label>
          <label className="rd-field">
            <span>Email address</span>
            <input name="email" type="email" required placeholder="you@example.com" />
          </label>
          <div className="rd-field">
            <span>Topic</span>
            <UiSelect
              name="topic"
              ariaLabel="Support topic"
              defaultValue="rider"
              options={[
                { value: "rider", label: "Rider support / fare review" },
                { value: "driver", label: "Driver approval & onboarding" },
                { value: "safety", label: "Safety or incident report" },
                { value: "business", label: "Rido for Business / partnerships" },
              ]}
            />
          </div>
          <label className="rd-field">
            <span>Message (include Trip ID if applicable)</span>
            <textarea name="message" rows={4} required placeholder="How can we help?" />
          </label>
          {sent && (
            <p
              role="status"
              style={{
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--rd-surface-alt)",
                color: "var(--rd-emerald)",
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              Message received! Our Dhaka support team will follow up shortly.
            </p>
          )}
          <button type="submit" className="rd-button rd-bright">
            <Send size={16} /> Send message
          </button>
        </form>
      </section>
    </main>
  );
}
