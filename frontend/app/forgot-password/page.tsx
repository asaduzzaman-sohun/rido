"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [devToken, setDevToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        message?: string;
        devResetToken?: string;
      };
      if (!res.ok) throw new Error(data.message || "Could not send reset code.");
      setNotice(data.message || "Reset code generated.");
      if (data.devResetToken) {
        setDevToken(data.devResetToken);
        setToken(data.devResetToken);
      }
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, newPassword }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not reset password.");
      setNotice(data.message || "Password updated.");
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-area">
      <section className="auth-panel">
        <h1>Reset password</h1>

        {step === "request" && (
          <form onSubmit={requestCode}>
            <p style={{ margin: 0, color: "var(--rd-muted)" }}>
              Enter your registered email address to generate a 15-minute
              password reset code.
            </p>
            <label>
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy ? "Sending…" : "Send reset code"}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={submitReset}>
            {notice && <p role="status">{notice}</p>}
            {devToken && (
              <p
                role="status"
                style={{
                  background: "var(--rd-surface)",
                  color: "var(--rd-ink-strong)",
                  border: "1px solid var(--rd-edge)",
                  padding: "0.7rem",
                  borderRadius: "0.5rem",
                  fontSize: "0.9rem",
                }}
              >
                Demo / Dev reset code: <strong>{devToken}</strong>
              </p>
            )}
            <label>
              Reset code
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="8-character code"
              />
            </label>
            <label>
              New password (min 8 characters)
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy ? "Updating…" : "Set new password"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div>
            <p role="status">{notice}</p>
            <Link href="/login">Return to Log in</Link>
          </div>
        )}

        {step !== "done" && (
          <p>
            Remembered your password? <Link href="/login">Log in</Link>
          </p>
        )}
      </section>
    </main>
  );
}
