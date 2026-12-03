"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { dash, labels, when, type Ride } from "../dashboardApi";
import { Field, QueryState, useFeedback } from "../shared";
import { RideCard } from "../Trips";
import s from "../dashboard.module.css";

function RateRideForm({
  ride,
  role,
}: {
  ride: Ride;
  role: "rider" | "driver";
}) {
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [rateRide, state] = dash.useRateRideMutation();
  const { act, notice } = useFeedback();

  return (
    <form
      className={s.form}
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await act(
          () => rateRide({ id: ride._id, score, comment: comment.trim() }).unwrap(),
          "Thanks for your review!",
        );
        if (ok) setComment("");
      }}
    >
      <h3>{role === "rider" ? "Rate your driver" : "Rate your rider"}</h3>
      <div className={s.stars} role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={`${s.starBtn} ${n <= score ? s.starActive : ""}`}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            aria-pressed={n === score}
            onClick={() => setScore(n)}
          >
            ★
          </button>
        ))}
        <small>{score} / 5</small>
      </div>
      <Field name="Comment (optional)">
        <textarea
          rows={3}
          maxLength={500}
          placeholder="Share a quick note about the trip…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </Field>
      {notice}
      <button disabled={state.isLoading}>Submit rating</button>
    </form>
  );
}

function Detail() {
  const id = useSearchParams().get("id") ?? "";
  const q = dash.useTripQuery(id, { skip: !id }),
    ride = q.currentData;
  const me = dash.useDashMeQuery().data;
  const canRate =
    ride &&
    ride.status === "completed" &&
    me &&
    ((me.role === "rider" && !ride.ratings?.riderToDriver && ride.driver) ||
      (me.role === "driver" && !ride.ratings?.driverToRider));

  return (
    <section className={s.card}>
      <div className={s.split}>
        <Link href="/dashboard?view=history">Back to ride history</Link>
        {ride && (
          <button
            type="button"
            className={s.subtle}
            onClick={() => window.print()}
          >
            Print / Save PDF receipt
          </button>
        )}
      </div>
      <h2>Trip details</h2>
      {!id && <p role="alert">Choose a ride from your history.</p>}
      <QueryState loading={q.isLoading} error={q.error} />
      {ride && (
        <>
          <RideCard ride={ride} details={false} />
          <p>Payment · {ride.paymentMethod}</p>
          <p>
            Rider · {ride.rider?.name}{" "}
            {ride.rider?.ratingCount ? (
              <span className={s.ratingBadge}>
                ★ {ride.rider.ratingAvg?.toFixed(1)} ({ride.rider.ratingCount})
              </span>
            ) : null}
          </p>
          {ride.driver && (
            <p>
              Driver · {ride.driver.name}{" "}
              {ride.driver.ratingCount ? (
                <span className={s.ratingBadge}>
                  ★ {ride.driver.ratingAvg?.toFixed(1)} ({ride.driver.ratingCount})
                </span>
              ) : null}{" "}
              {ride.driver.vehicle} {ride.driver.phone}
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
          {(ride.ratings?.riderToDriver || ride.ratings?.driverToRider) && (
            <>
              <h3>Ratings & reviews</h3>
              <ul className={s.reviewList}>
                {ride.ratings?.riderToDriver && (
                  <li className={s.reviewItem}>
                    <div className={s.split}>
                      <strong>Rider → Driver</strong>
                      <span className={s.ratingBadge}>
                        {"★".repeat(ride.ratings.riderToDriver.score)} (
                        {ride.ratings.riderToDriver.score}/5)
                      </span>
                    </div>
                    {ride.ratings.riderToDriver.comment && (
                      <p>{ride.ratings.riderToDriver.comment}</p>
                    )}
                    <small>{when(ride.ratings.riderToDriver.at)}</small>
                  </li>
                )}
                {ride.ratings?.driverToRider && (
                  <li className={s.reviewItem}>
                    <div className={s.split}>
                      <strong>Driver → Rider</strong>
                      <span className={s.ratingBadge}>
                        {"★".repeat(ride.ratings.driverToRider.score)} (
                        {ride.ratings.driverToRider.score}/5)
                      </span>
                    </div>
                    {ride.ratings.driverToRider.comment && (
                      <p>{ride.ratings.driverToRider.comment}</p>
                    )}
                    <small>{when(ride.ratings.driverToRider.at)}</small>
                  </li>
                )}
              </ul>
            </>
          )}
          {canRate && (me.role === "rider" || me.role === "driver") && (
            <RateRideForm ride={ride} role={me.role} />
          )}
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
