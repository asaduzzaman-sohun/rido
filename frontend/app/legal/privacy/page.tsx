import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Rido collects, uses, and protects your account, location, and trip data.",
};

export default function PrivacyPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Legal</span>
        <h1>Privacy Policy</h1>
        <p>Effective date: January 1, 2026 · Rido Mobility Ltd., Dhaka, Bangladesh</p>
      </header>

      <article className="rd-prose">
        <section>
          <h2>1. Information We Collect</h2>
          <ul>
            <li>Account details: name, email address, phone number, emergency contact, and (for drivers) vehicle details.</li>
            <li>Trip data: pickup and destination addresses, optional GPS coordinates, fare quotes, payment method, and status timestamps.</li>
            <li>Driver location: GPS coordinates shared while online or on an active ride for nearby matching and live trip tracking.</li>
          </ul>
        </section>
        <section>
          <h2>2. How We Use Your Data</h2>
          <p>
            We use your information strictly to match riders with nearby
            drivers, display accurate live trip progress, calculate earnings and
            analytics, maintain platform safety, and respond to support requests.
          </p>
        </section>
        <section>
          <h2>3. Security & Retention</h2>
          <p>
            Passwords are stored using salted bcrypt hashes and never logged.
            Changing your password immediately invalidates earlier authentication
            tokens. We do not sell personal data to third-party advertisers.
          </p>
        </section>
      </article>
    </main>
  );
}
