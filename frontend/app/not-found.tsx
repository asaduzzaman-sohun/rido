import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="rd-page">
      <div
        className="rd-card rd-card-white"
        style={{ maxWidth: 560, margin: "40px auto", textAlign: "center", justifyItems: "center", padding: "48px 28px" }}
      >
        <span className="rd-icon">
          <Compass size={22} />
        </span>
        <span className="rd-tag">404 · Page not found</span>
        <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 3.2rem)", margin: "6px 0" }}>
          Off the map.
        </h1>
        <p style={{ maxWidth: "40ch" }}>
          The page you’re looking for may have moved or doesn’t exist. Head back
          home or jump straight into your ride dashboard.
        </p>
        <div className="rd-actions" style={{ justifyContent: "center" }}>
          <Link className="rd-button rd-bright" href="/">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <Link className="rd-button rd-outline" href="/dashboard">
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
