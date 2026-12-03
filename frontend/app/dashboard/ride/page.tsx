"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { dash, labels, when } from "../dashboardApi";
import { QueryState } from "../shared";
import { RideCard } from "../Trips";
import s from "../dashboard.module.css";
function Detail() {
  const id = useSearchParams().get("id") ?? "";
  const q = dash.useTripQuery(id, { skip: !id }),
    ride = q.currentData;
  return (
    <section className={s.card}>
      <Link href="/dashboard?view=history">Back to ride history</Link>
      <h2>Trip details</h2>
      {!id && <p role="alert">Choose a ride from your history.</p>}
      <QueryState loading={q.isLoading} error={q.error} />
      {ride && (
        <>
          <RideCard ride={ride} details={false} />
          <p>Payment · {ride.paymentMethod}</p>
          <p>Rider · {ride.rider?.name}</p>
          {ride.driver && (
            <p>
              Driver · {ride.driver.name} {ride.driver.vehicle}{" "}
              {ride.driver.phone}
            </p>
          )}
          <h3>Ride timeline</h3>
          <ol className={s.timeline}>
            {ride.history.map((item, index) => (
              <li key={index}>
                <strong>{labels[item.status]}</strong>
                <time dateTime={item.at}>{when(item.at)}</time>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Detail />
    </Suspense>
  );
}
