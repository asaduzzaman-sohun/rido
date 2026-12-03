import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy",
  description: "Clear cancellation windows and fare dispute guidelines for Rido rides.",
};

export default function RefundPage() {
  return (
    <main className="rd-page">
      <header>
        <span className="rd-tag">Legal</span>
        <h1>Cancellation & Refund Policy</h1>
        <p>Effective date: January 1, 2026 · Rido Mobility Ltd.</p>
      </header>

      <article className="rd-prose">
        <section>
          <h2>1. Rider Cancellations</h2>
          <p>
            Riders may cancel any ride in the <strong>requested</strong> state
            before a driver accepts with zero cancellation fee.
          </p>
        </section>
        <section>
          <h2>2. Driver Cancellations</h2>
          <p>
            Assigned drivers may cancel an <strong>accepted</strong> ride prior
            to pickup if they encounter a vehicle issue or safety concern. No
            charge is billed to the rider for driver-initiated cancellations.
          </p>
        </section>
        <section>
          <h2>3. Fare Reviews & Support</h2>
          <p>
            If you believe a completed trip fare was recorded incorrectly,
            contact our support team within 7 days with your Trip ID from your
            ride history so our admin team can review the trip timeline.
          </p>
        </section>
      </article>
    </main>
  );
}
