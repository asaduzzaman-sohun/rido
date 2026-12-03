"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  dash,
  labels,
  money,
  when,
  type Booking,
  type Ride,
  type User,
  type Status,
} from "./dashboardApi";
import { Field, QueryState, useFeedback } from "./shared";
import Safety from "./Safety";
import s from "./dashboard.module.css";

const Map = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => <p>Loading map…</p>,
});
const stops: Record<string, [number, number]> = {
  "Dhanmondi 27, Dhaka": [90.3744, 23.7568],
  "Gulshan 1, Dhaka": [90.4168, 23.7807],
  "Banani 11, Dhaka": [90.4011, 23.7937],
  "Farmgate, Dhaka": [90.3891, 23.7574],
  "Dhaka University, Dhaka": [90.3931, 23.733],
  "Dhaka Airport, Dhaka": [90.4006, 23.8513],
};
function BookingForm() {
  const [pickup, setPickup] = useState(""),
    [destination, setDestination] = useState(""),
    [payment, setPayment] = useState("cash");
  const [quote, setQuote] = useState<number | null>(null);
  const [estimate, est] = dash.useEstimateMutation(),
    [book, saving] = dash.useBookMutation();
  const { act, notice } = useFeedback();
  const [invalid, setInvalid] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("pickup");
    const d = params.get("destination");
    if (p) setPickup(p);
    if (d) setDestination(d);
  }, []);
  const pickupStop = stops[pickup];
  const nearby = dash.useNearbyDriversQuery(
    pickupStop
      ? { lng: pickupStop[0], lat: pickupStop[1], radiusKm: 10 }
      : { lng: 0, lat: 0 },
    { skip: !pickupStop, pollingInterval: 15000 },
  );
  const body: Booking = {
    pickup: pickup.trim(),
    destination: destination.trim(),
    paymentMethod: payment,
    ...(stops[pickup] && stops[destination]
      ? {pickupCoords: stops[pickup], destinationCoords: stops[destination]}
      : {}),
  };
  function reset() {
    setQuote(null);
    setInvalid("");
  }
  return (
    <section className={s.card}>
      <h2>Book a ride</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            !body.pickup ||
            !body.destination ||
            body.pickup.toLowerCase() === body.destination.toLowerCase()
          ) {
            setInvalid("Enter two different addresses.");
            return;
          }
          if (quote === null) {
            const reply = await act(
              () => estimate(body).unwrap(),
              "Fare estimate ready.",
            );
            if (reply) setQuote(reply.value.fare);
          } else await act(() => book(body).unwrap(), "Ride requested.");
        }}
      >
        <fieldset
          disabled={est.isLoading || saving.isLoading}
          className={s.form}
        >
          <Field name="Pickup">
            <input
              required
              maxLength={160}
              list="dhaka-stops"
              placeholder="Enter your pickup address"
              value={pickup}
              onChange={(e) => {
                setPickup(e.target.value);
                reset();
              }}
            />
          </Field>
          <Field name="Destination">
            <input
              required
              maxLength={160}
              list="dhaka-stops"
              placeholder="Where are you going?"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                reset();
              }}
            />
          </Field>
          <datalist id="dhaka-stops">
            {Object.keys(stops).map((stop) => (
              <option key={stop}>{stop}</option>
            ))}
          </datalist>
          <Field name="Payment method">
            <select
              value={payment}
              onChange={(e) => {
                setPayment(e.target.value);
                reset();
              }}
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="wallet">Wallet</option>
            </select>
          </Field>
          {pickupStop && nearby.data && (
            <div className={s.nearbyBanner} role="status">
              {nearby.data.count > 0 ? (
                <>
                  <strong>
                    {nearby.data.count}{" "}
                    {nearby.data.count === 1 ? "driver" : "drivers"} nearby
                  </strong>{" "}
                  · closest ~{nearby.data.drivers[0].distanceKm} km (
                  {nearby.data.drivers[0].etaMinutes} min)
                </>
              ) : (
                "No GPS-located drivers within 10 km yet — your request will broadcast to all online drivers."
              )}
            </div>
          )}
          {quote !== null && (
            <div className={s.fare}>
              Estimated fare <strong>{money(quote)}</strong>
            </div>
          )}
          {invalid && <p role="alert">{invalid}</p>}
          {notice}
          <button>{quote === null ? "Estimate fare" : "Request ride"}</button>
        </fieldset>
      </form>
    </section>
  );
}
export function RideCard({
  ride,
  details = true,
}: {
  ride: Ride;
  details?: boolean;
}) {
  return (
    <div className={s.trip}>
      <div className={s.tripHead}>
        <div className={s.actions}>
          <span className={s.pill}>{labels[ride.status]}</span>
          {ride.distanceKm != null && (
            <span className={s.ratingBadge}>
              {ride.distanceKm} km away · ~{ride.etaMinutes ?? 2} min
            </span>
          )}
        </div>
        <strong>{money(ride.fare)}</strong>
      </div>
      <div className={s.route}>
        <div>
          <small>Pickup</small>
          <strong>{ride.pickup}</strong>
        </div>
        <div>
          <small>Destination</small>
          <strong>{ride.destination}</strong>
        </div>
      </div>
      <div className={s.tripFoot}>
        <span>{when(ride.createdAt)}</span>
        {details && (
          <Link href={"/dashboard/ride?id=" + encodeURIComponent(ride._id)}>
            Trip details
          </Link>
        )}
      </div>
    </div>
  );
}
function LiveLocation({ id }: { id: string }) {
  const [tracking, setTracking] = useState(false),
    [message, setMessage] = useState("");
  const [send] = dash.useLocationMutation();
  useEffect(() => {
    if (!tracking) return;
    if (!navigator.geolocation) {
      setMessage("Geolocation is unavailable.");
      setTracking(false);
      return;
    }
    let mounted = true;
    let busy = false;
    const watch = navigator.geolocation.watchPosition(
      async (p) => {
        if (busy || !mounted) return;
        busy = true;
        try {
          await send({
            id,
            lng: p.coords.longitude,
            lat: p.coords.latitude,
          }).unwrap();
          if (mounted) setMessage("Driver location updated.");
        } catch {
          if (mounted)
            setMessage("Could not upload location. Check your connection.");
        } finally {
          busy = false;
        }
      },
      () => {
        if (mounted) {
          setMessage(
            "Unable to get GPS location. Check your browser permission.",
          );
          setTracking(false);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    );
    return () => {
      mounted = false;
      navigator.geolocation.clearWatch(watch);
    };
  }, [tracking, send, id]);
  return (
    <div>
      <button
        className={s.subtle}
        onClick={() => {
          setTracking(!tracking);
          setMessage("");
        }}
      >
        {tracking ? "Stop sharing GPS" : "Share driver GPS"}
      </button>
      <small role="status">{message}</small>
    </div>
  );
}
const RIDE_STEPS: { key: Status; label: string }[] = [
  { key: "requested", label: "Requested" },
  { key: "accepted", label: "Accepted" },
  { key: "picked_up", label: "Picked up" },
  { key: "in_transit", label: "In transit" },
  { key: "completed", label: "Completed" },
];

function RideStepper({ status }: { status: Status }) {
  const current = RIDE_STEPS.findIndex((st) => st.key === status);
  if (current < 0) return null;
  return (
    <ol className={s.stepper} aria-label="Ride progress">
      {RIDE_STEPS.map((st, idx) => {
        const done = idx < current;
        const active = idx === current;
        return (
          <li
            key={st.key}
            className={`${s.stepItem} ${done ? s.stepDone : ""} ${active ? s.stepActive : ""}`}
            aria-current={active ? "step" : undefined}
          >
            <span className={s.stepDot}>{done ? "✓" : idx + 1}</span>
            <small>{st.label}</small>
          </li>
        );
      })}
    </ol>
  );
}

function ActiveTrip({ ride, user }: { ride: Ride; user: User }) {
  const [update, state] = dash.useTransitionMutation();
  const { act, notice } = useFeedback();
  const next: Partial<Record<Status, [Status, string]>> = {
    accepted: ["picked_up", "Confirm pickup"],
    picked_up: ["in_transit", "Start trip"],
    in_transit: ["completed", "Complete trip"],
  };
  const step = next[ride.status];
  const change = (status: Status) =>
    act(() => update({ id: ride._id, status }).unwrap(), "Ride updated.");
  return (
    <section className={s.card}>
      <h2>Your active ride</h2>
      <RideStepper status={ride.status} />
      <RideCard ride={ride} />
      {ride.driver && (
        <p>
          <strong>Driver · {ride.driver.name}</strong>{" "}
          {ride.driver.ratingCount ? (
            <span className={s.ratingBadge}>
              ★ {ride.driver.ratingAvg?.toFixed(1)} ({ride.driver.ratingCount})
            </span>
          ) : null}{" "}
          {ride.driver.vehicle} {ride.driver.phone}
        </p>
      )}
      {user.role === "driver" && (
        <p>
          <strong>Rider · {ride.rider.name}</strong>{" "}
          {ride.rider.ratingCount ? (
            <span className={s.ratingBadge}>
              ★ {ride.rider.ratingAvg?.toFixed(1)} ({ride.rider.ratingCount})
            </span>
          ) : null}{" "}
          {ride.rider.phone}
        </p>
      )}
      {ride.pickupCoords?.length ||
      ride.destinationCoords?.length ||
      ride.driverLocation?.lat != null ? (
        <Map ride={ride} />
      ) : null}
      <div className={s.actions}>
        {user.role === "driver" && step && (
          <button disabled={state.isLoading} onClick={() => change(step[0])}>
            {step[1]}
          </button>
        )}
        {((user.role === "rider" && ride.status === "requested") ||
          (user.role === "driver" && ride.status === "accepted")) && (
          <button
            disabled={state.isLoading}
            className={s.subtle}
            onClick={() => change("cancelled")}
          >
            Cancel ride
          </button>
        )}
      </div>
      {user.role === "driver" && <LiveLocation id={ride._id} />}
      {notice}
      <Safety user={user} ride={ride} />
    </section>
  );
}
function Offers() {
  const q = dash.useIncomingQuery(undefined, { pollingInterval: 15000 });
  const [change, state] = dash.useTransitionMutation();
  const { act, notice } = useFeedback();
  return (
    <section className={s.card}>
      <h2>Incoming requests</h2>
      <QueryState loading={q.isLoading} error={q.error} />
      {notice}
      {q.data?.length === 0 && <p>Waiting for ride requests.</p>}
      {q.data?.map((ride) => (
        <div className={s.offer} key={ride._id}>
          <RideCard ride={ride} details={false} />
          <div className={s.actions}>
            {(["accepted", "rejected"] as const).map((status) => (
              <button
                key={status}
                className={status === "rejected" ? s.subtle : ""}
                disabled={state.isLoading}
                onClick={() =>
                  act(
                    () => change({ id: ride._id, status }).unwrap(),
                    status === "accepted"
                      ? "Ride accepted."
                      : "Request declined.",
                  )
                }
              >
                {status === "accepted" ? "Accept ride" : "Decline"}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
export function Workspace({ user }: { user: User }) {
  const q = dash.useActiveQuery(undefined, { pollingInterval: 15000 });
  const [toggle, state] = dash.useAvailabilityMutation();
  const [setLocation, locState] = dash.useUpdateDriverLocationMutation();
  const [hub, setHub] = useState("");
  const { act, notice } = useFeedback();
  const locFeedback = useFeedback();
  return (
    <div className={s.stack}>
      {user.role === "driver" && (
        <section className={s.card}>
          <div className={s.split}>
            <div>
              <h2>Availability</h2>
              <p>
                {user.online
                  ? "Online · Receiving ride requests"
                  : "Offline · Requests paused"}
              </p>
            </div>
            <button
              disabled={state.isLoading || user.status !== "active"}
              onClick={() =>
                act(
                  () => toggle(!user.online).unwrap(),
                  user.online ? "You are offline." : "You are online.",
                )
              }
            >
              {user.online ? "Go offline" : "Go online"}
            </button>
          </div>
          {notice}
          {user.status === "active" && (
            <div className={s.actions}>
              <button
                type="button"
                className={s.subtle}
                disabled={locState.isLoading}
                onClick={() => {
                  if (!navigator.geolocation) {
                    void locFeedback.act(
                      () => Promise.reject({ data: { message: "Geolocation unavailable. Select a Dhaka area instead." } }),
                      "",
                    );
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      void locFeedback.act(
                        () =>
                          setLocation({
                            lng: pos.coords.longitude,
                            lat: pos.coords.latitude,
                          }).unwrap(),
                        "Driver GPS position updated for nearby matching.",
                      );
                    },
                    () => {
                      void locFeedback.act(
                        () => Promise.reject({ data: { message: "Could not read GPS. Select a Dhaka area instead." } }),
                        "",
                      );
                    },
                    { enableHighAccuracy: true, timeout: 10000 },
                  );
                }}
              >
                Use my GPS location
              </button>
              <select
                aria-label="Set driver area"
                value={hub}
                disabled={locState.isLoading}
                onChange={(e) => {
                  const name = e.target.value;
                  setHub(name);
                  const coords = stops[name];
                  if (coords) {
                    void locFeedback.act(
                      () =>
                        setLocation({ lng: coords[0], lat: coords[1] }).unwrap(),
                      `Location set to ${name}.`,
                    );
                  }
                }}
              >
                <option value="">Or set Dhaka area…</option>
                {Object.keys(stops).map((stop) => (
                  <option key={stop} value={stop}>
                    {stop}
                  </option>
                ))}
              </select>
              {user.location && (
                <small>
                  Active GPS: {user.location.lat.toFixed(4)},{" "}
                  {user.location.lng.toFixed(4)}
                </small>
              )}
            </div>
          )}
          {locFeedback.notice}
        </section>
      )}
      <QueryState loading={q.isLoading} error={q.error} />
      {q.data ? (
        <ActiveTrip user={user} ride={q.data} />
      ) : q.isSuccess ? (
        user.role === "rider" ? (
          <BookingForm />
        ) : user.online ? (
          <Offers />
        ) : (
          <section className={s.card}>
            <h2>Incoming requests</h2>
            <p>Go online to see available rides.</p>
          </section>
        )
      ) : null}
    </div>
  );
}
