"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";

interface StatusAccount {
  status: string;
  role: string;
  vehicle?: string;
  vehiclePlate?: string;
  licenseNumber?: string;
  nidNumber?: string;
  kycStatus?: string;
  kycNotes?: string;
}

const accounts = api.injectEndpoints({
  endpoints: (build) => ({
    accountStatus: build.query<StatusAccount, void>({ query: () => "me" }),
    submitKyc: build.mutation<
      StatusAccount,
      {
        vehicle: string;
        vehiclePlate: string;
        licenseNumber: string;
        nidNumber: string;
      }
    >({
      query: (body) => ({ url: "me/kyc", method: "PATCH", body }),
    }),
  }),
});

export default function Status() {
  const router = useRouter();
  const { data, error, isLoading, refetch } = accounts.useAccountStatusQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  );
  const [submitKyc, kycState] = accounts.useSubmitKycMutation();
  const [kycMsg, setKycMsg] = useState("");
  const [kycErr, setKycErr] = useState("");

  useEffect(() => {
    if (
      !localStorage.getItem("rido.token") ||
      (error && "status" in error && error.status === 401)
    )
      router.replace("/login");
    else if (data?.status === "active") router.replace("/dashboard");
  }, [data, error, router]);

  async function onKycSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setKycMsg("");
    setKycErr("");
    const f = new FormData(e.currentTarget);
    try {
      await submitKyc({
        vehicle: String(f.get("vehicle") ?? "").trim(),
        vehiclePlate: String(f.get("vehiclePlate") ?? "").trim(),
        licenseNumber: String(f.get("licenseNumber") ?? "").trim(),
        nidNumber: String(f.get("nidNumber") ?? "").trim(),
      }).unwrap();
      setKycMsg("KYC details submitted for administrator review.");
      void refetch();
    } catch (err) {
      const msg = (err as { data?: { message?: string } })?.data?.message;
      setKycErr(msg || "Could not submit KYC details.");
    }
  }

  return (
    <main className="auth-area">
      <section className="auth-panel">
        <h1>Account status</h1>
        {isLoading ? (
          <p>Checking your account…</p>
        ) : data ? (
          <>
            <p>
              Your account is <strong>{data.status}</strong>.{" "}
              {data.status === "pending"
                ? "An administrator will review your driver account."
                : "Contact the Rido team to request a review."}
            </p>
            {data.role === "driver" && data.status === "pending" && (
              <form onSubmit={onKycSubmit} style={{ marginTop: "1rem" }}>
                <p style={{ margin: 0, fontSize: "0.9rem" }}>
                  KYC status: <strong>{data.kycStatus || "not_submitted"}</strong>
                  {data.kycNotes ? ` — ${data.kycNotes}` : ""}
                </p>
                <label>
                  Vehicle model
                  <input
                    name="vehicle"
                    required
                    defaultValue={data.vehicle ?? ""}
                    placeholder="Toyota Axio (Silver)"
                  />
                </label>
                <label>
                  Registration plate
                  <input
                    name="vehiclePlate"
                    required
                    defaultValue={data.vehiclePlate ?? ""}
                    placeholder="DHAKA METRO-GA 12-3456"
                  />
                </label>
                <label>
                  Driving license #
                  <input
                    name="licenseNumber"
                    required
                    defaultValue={data.licenseNumber ?? ""}
                  />
                </label>
                <label>
                  National ID (NID)
                  <input
                    name="nidNumber"
                    required
                    defaultValue={data.nidNumber ?? ""}
                  />
                </label>
                {kycErr && <p role="alert">{kycErr}</p>}
                {kycMsg && <p role="status">{kycMsg}</p>}
                <button disabled={kycState.isLoading}>
                  {kycState.isLoading ? "Submitting…" : "Submit KYC details"}
                </button>
              </form>
            )}
          </>
        ) : (
          <p role="alert">Could not load your account status.</p>
        )}
        <p>
          <Link href="/contact">Contact Rido</Link>
        </p>
        <div style={{ display: "flex", gap: "0.6rem" }}>
          <button type="button" onClick={() => refetch()}>
            Check again
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("rido.token");
              window.dispatchEvent(new Event("rido-auth"));
              router.replace("/login");
            }}
          >
            Log out
          </button>
        </div>
      </section>
    </main>
  );
}
