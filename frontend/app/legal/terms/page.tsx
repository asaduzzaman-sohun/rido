import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms and conditions governing use of the Rido ride booking platform in Bangladesh.",
};

export default function TermsPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Legal</span>
        <h1>Terms of Service</h1>
        <p>Effective date: January 1, 2026 · Rido Mobility Ltd., Dhaka, Bangladesh</p>
      </header>

      <article className="rd-prose">
        <section>
          <h2>1. Using Rido</h2>
          <p>
            By registering a rider or driver account on Rido, you agree to
            provide accurate personal information, maintain the security of your
            password, and follow all applicable Bangladesh traffic and safety
            laws.
          </p>
        </section>
        <section>
          <h2>2. Rider & Driver Accounts</h2>
          <ul>
            <li>Riders may hold one active booking at a time.</li>
            <li>Drivers require administrator approval before going online and may accept one active ride at a time.</li>
            <li>Rido reserves the right to suspend or block accounts that violate community safety standards or engage in fraudulent activity.</li>
          </ul>
        </section>
        <section>
          <h2>3. Fares & Payments</h2>
          <p>
            All fares are quoted in Bangladeshi Taka (BDT) and locked when a
            ride request is created. Riders agree to pay the quoted fare via the
            selected payment method (Cash, Card, or Wallet) upon trip completion.
          </p>
        </section>
        <section>
          <h2>4. Community Conduct & Ratings</h2>
          <p>
            Riders and drivers are expected to treat one another with respect.
            Two-way ratings and reviews must reflect genuine trip experiences
            and must not contain abusive or discriminatory language.
          </p>
        </section>
      </article>
    </main>
  );
}
