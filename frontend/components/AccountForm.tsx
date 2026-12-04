"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useDispatch } from "react-redux";
import { Car, Eye, EyeOff, User as UserIcon } from "lucide-react";
import { api } from "@/lib/api";

type Session = { token: string; user: { status: string; role: string } };
const auth = api.injectEndpoints({
  endpoints: (build) => ({
    authenticate: build.mutation<
      Session,
      { register: boolean; fields: Record<string, string> }
    >({
      query: ({ register, fields }) => ({
        url: register ? "auth/register" : "auth/login",
        method: "POST",
        body: fields,
      }),
    }),
  }),
});

function passwordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  const colors = ["#b9382c", "#d97724", "#c99b18", "#2d8a56", "#116346"];
  return { score, label: labels[score], color: colors[score] };
}

const SHOW_DEMO_SHORTCUTS =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
  (process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_DEMO_MODE !== "false");

const DEMO_ACCOUNTS = [
  { label: "Rider", name: "Nusrat Jahan", email: "rider@rido.demo" },
  { label: "Driver (Online)", name: "Kamrul Hasan", email: "driver1@rido.demo" },
  { label: "Driver (Pending)", name: "Sajid Hossain", email: "pending.driver@rido.demo" },
  { label: "Admin", name: "Rido Admin", email: "admin@rido.demo" },
] as const;

export default function AccountForm({ register = false }: { register?: boolean }) {
  const dispatch = useDispatch();
  const [authenticate, { isLoading }] = auth.useAuthenticateMutation();
  const [error, setError] = useState("");
  const [role, setRole] = useState<"rider" | "driver">("rider");
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);

  async function loginAs(email: string, password: string) {
    setError("");
    try {
      const { user, token } = await authenticate({
        register: false,
        fields: { email, password },
      }).unwrap();
      dispatch(api.util.resetApiState());
      localStorage.setItem("rido.token", token);
      window.dispatchEvent(new Event("rido-auth"));
      window.location.assign(user.status === "active" ? "/dashboard" : "/status");
    } catch (failure) {
      const details = failure as { data?: { message?: string } };
      setError(
        details.data?.message ||
          "Could not reach Rido. Make sure the backend is running and demo accounts are seeded.",
      );
    }
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("role") === "driver") {
      setRole("driver");
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget)) as Record<
      string,
      string
    >;
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      const trimmed = k === "password" ? v : v.trim();
      if (trimmed) fields[k] = trimmed;
    }
    if (register) fields.role = role;
    setError("");
    try {
      const { user, token } = await authenticate({ register, fields }).unwrap();
      dispatch(api.util.resetApiState());
      localStorage.setItem("rido.token", token);
      window.dispatchEvent(new Event("rido-auth"));
      window.location.assign(user.status === "active" ? "/dashboard" : "/status");
    } catch (failure) {
      const details = failure as { data?: { message?: string } };
      setError(
        details.data?.message ||
          "Could not reach Rido. Check your connection and try again.",
      );
    }
  }

  const strength = passwordStrength(pw);

  return (
    <main className="auth-area">
      <section className="auth-panel">
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <form onSubmit={submit}>
          {register && (
            <>
              <div className="role-picker" role="radiogroup" aria-label="Account role">
                <button
                  type="button"
                  className={`role-card ${role === "rider" ? "role-active" : ""}`}
                  aria-pressed={role === "rider"}
                  onClick={() => setRole("rider")}
                >
                  <UserIcon size={18} />
                  <strong>Rider</strong>
                  <small>Book rides instantly</small>
                </button>
                <button
                  type="button"
                  className={`role-card ${role === "driver" ? "role-active" : ""}`}
                  aria-pressed={role === "driver"}
                  onClick={() => setRole("driver")}
                >
                  <Car size={18} />
                  <strong>Driver</strong>
                  <small>Drive & earn in Dhaka</small>
                </button>
              </div>
              <label>
                Full name
                <input name="name" required maxLength={100} autoComplete="name" />
              </label>
              <label>
                Phone number (optional)
                <input name="phone" type="tel" placeholder="+8801..." autoComplete="tel" />
              </label>
            </>
          )}

          <label>
            Email address
            <input type="email" name="email" autoComplete="email" required />
          </label>

          <label>
            Password
            <div className="pw-wrap">
              <input
                type={showPw ? "text" : "password"}
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? 8 : 1}
                required
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
              <button
                type="button"
                className="pw-toggle"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw(!showPw)}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {register && pw.length > 0 && (
            <div className="pw-meter" aria-live="polite">
              <div className="pw-bar-track">
                <div
                  className="pw-bar-fill"
                  style={{
                    width: `${(strength.score / 4) * 100}%`,
                    background: strength.color,
                  }}
                />
              </div>
              <small style={{ color: strength.color, fontWeight: 600 }}>
                Password strength: {strength.label}
              </small>
            </div>
          )}

          {register && role === "driver" && (
            <fieldset className="kyc-box">
              <legend>Driver verification (optional now, required for approval)</legend>
              <label>
                Vehicle model
                <input name="vehicle" placeholder="e.g. Toyota Axio (Silver)" maxLength={150} />
              </label>
              <label>
                Vehicle registration plate
                <input name="vehiclePlate" placeholder="e.g. DHAKA METRO-GA 12-3456" maxLength={40} />
              </label>
              <label>
                Driving license number
                <input name="licenseNumber" placeholder="e.g. DL-BD-123456" maxLength={60} />
              </label>
              <label>
                National ID (NID)
                <input name="nidNumber" placeholder="10 or 17 digit NID" maxLength={40} />
              </label>
            </fieldset>
          )}

          {!register && (
            <div style={{ textAlign: "right", marginTop: -4 }}>
              <Link href="/forgot-password" style={{ fontSize: "0.88rem" }}>
                Forgot password?
              </Link>
            </div>
          )}

          {error && <p role="alert">{error}</p>}
          <button disabled={isLoading}>
            {isLoading ? "Please wait…" : register ? "Create account" : "Log in"}
          </button>
        </form>
        <p>
          {register ? "Already have an account?" : "New to Rido?"}{" "}
          <Link href={register ? "/login" : "/register"}>
            {register ? "Log in" : "Create an account"}
          </Link>
        </p>
        {!register && SHOW_DEMO_SHORTCUTS && (
          <div className="demo-shortcuts">
            <small>Quick demo login (1-click · password: DemoPass123!)</small>
            <div className="demo-grid">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={isLoading}
                  className="demo-btn"
                  onClick={() => void loginAs(acc.email, "DemoPass123!")}
                >
                  <strong>{acc.label}</strong>
                  <span>{acc.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
