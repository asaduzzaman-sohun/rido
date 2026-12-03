"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  dash,
  labels,
  money,
  when,
  type Booking,
  type EstimateResult,
  type Ride,
  type Status,
  type User,
  type VehicleType,
} from "./dashboardApi";
import { Field, QueryState, useFeedback } from "./shared";
import Safety from "./Safety";
import UiSelect from "@/components/UiSelect";
import s from "./dashboard.module.css";

const Map = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => <p>Loading map…</p>,
});

const BookingMap = dynamic(() => import("./BookingMap"), {
  ssr: false,
  loading: () => <p>Loading interactive Dhaka map…</p>,
});

const stops: Record<string, [number, number]> = {
  "Dhanmondi 27, Dhaka": [90.3744, 23.7568],
  "Gulshan 1, Dhaka": [90.4168, 23.7807],
  "Banani 11, Dhaka": [90.4011, 23.7937],
  "Farmgate, Dhaka": [90.3891, 23.7574],
  "Dhaka University, Dhaka": [90.3931, 23.733],
  "Dhaka Airport, Dhaka": [90.4006, 23.8513],
  "Uttara Sector 7, Dhaka": [90.4004, 23.8728],
  "Mirpur 10, Dhaka": [90.3688, 23.8069],
};

const TIERS: {
  id: VehicleType;
  label: string;
  seats: string;
  base: number;
  perKm: number;
  flat: number;
}[] = [
  { id: "bike", label: "Rido Bike", seats: "1 seat", base: 30, perKm: 12, flat: 80 },
  { id: "cng", label: "Rido CNG", seats: "3 seats", base: 45, perKm: 14, flat: 110 },
  { id: "car", label: "Rido Car", seats: "4 seats · AC", base: 65, perKm: 18, flat: 150 },
  { id: "premier", label: "Premier", seats: "4 seats · AC+", base: 110, perKm: 26, flat: 240 },
];

const VEHICLE_LABELS: Record<VehicleType, string> = {
  bike: "Bike",
  cng: "CNG",
  car: "Car",
  premier: "Premier",
};

interface PlaceSuggestion {
  label: string;
  coords: [number, number];
}

interface SavedPlaces {
  home?: PlaceSuggestion;
  work?: PlaceSuggestion;
}

function quickDistanceKm(a: [number, number], b: [number, number]): number {
  const [lon1, lat1] = a.map((v) => (v * Math.PI) / 180);
  const [lon2, lat2] = b.map((v) => (v * Math.PI) / 180);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

async function reverseGeocode(coords: [number, number]): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords[1]}&lon=${coords[0]}`,
    );
    if (!res.ok) return `${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`;
    const data = (await res.json()) as { display_name?: string };
    if (data.display_name) {
      return data.display_name.split(",").slice(0, 3).join(",").trim();
    }
  } catch {
    // fallback below
  }
  return `${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`;
}

function AddressSearch({
  label,
  value,
  placeholder,
  onChangeText,
  onSelectPlace,
  onUseGps,
  onFocusField,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (v: string) => void;
  onSelectPlace: (place: PlaceSuggestion) => void;
  onUseGps?: () => void;
  onFocusField?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<PlaceSuggestion[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const q = value.trim().toLowerCase();
  const localMatches: PlaceSuggestion[] = Object.entries(stops)
    .filter(([name]) => !q || name.toLowerCase().includes(q))
    .slice(0, 5)
    .map(([label, coords]) => ({ label, coords }));

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 3) {
      setRemote([]);
      return;
    }
    const controller = new AbortController();
    timer.current = setTimeout(() => {
      void fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=bd&limit=4&q=${encodeURIComponent(value.trim())}`,
        { signal: controller.signal },
      )
        .then((r) => (r.ok ? r.json() : []))
        .then(
          (
            rows: { display_name: string; lon: string; lat: string }[],
          ) => {
            setRemote(
              rows.map((r) => ({
                label: r.display_name.split(",").slice(0, 3).join(",").trim(),
                coords: [Number(r.lon), Number(r.lat)],
              })),
            );
          },
        )
        .catch(() => {});
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      controller.abort();
    };
  }, [value]);

  const combined = [...localMatches];
  for (const item of remote) {
    if (!combined.some((c) => c.label.toLowerCase() === item.label.toLowerCase())) {
      combined.push(item);
    }
  }

  return (
    <div className={s.autocomplete}>
      <Field name={label}>
        <div className={s.inputRow}>
          <input
            required
            maxLength={160}
            placeholder={placeholder}
            value={value}
            onFocus={() => {
              setOpen(true);
              onFocusField?.();
            }}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              onChangeText(e.target.value);
              setOpen(true);
            }}
          />
          {onUseGps && (
            <button
              type="button"
              className={s.subtle}
              onClick={onUseGps}
              title="Use my current GPS location"
            >
              GPS
            </button>
          )}
        </div>
      </Field>
      {open && combined.length > 0 && (
        <ul className={s.suggestions} role="listbox" aria-label={`${label} suggestions`}>
          {combined.slice(0, 6).map((place) => (
            <li key={`${place.label}-${place.coords[0]}`}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelectPlace(place);
                  setOpen(false);
                }}
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BookingForm() {
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupCoords, setPickupCoords] = useState<[number, number] | undefined>();
  const [destinationCoords, setDestinationCoords] = useState<[number, number] | undefined>();
  const [pinMode, setPinMode] = useState<"pickup" | "destination">("pickup");
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [promoCode, setPromoCode] = useState("");
  const [payment, setPayment] = useState("cash");
  const [quote, setQuote] = useState<EstimateResult | null>(null);
  const [saved, setSaved] = useState<SavedPlaces>({});
  const [estimate, est] = dash.useEstimateMutation();
  const [book, saving] = dash.useBookMutation();
  const { act, notice } = useFeedback();
  const [pickupErr, setPickupErr] = useState("");
  const [destErr, setDestErr] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("pickup");
    const d = params.get("destination");
    if (p) {
      setPickup(p);
      if (stops[p]) setPickupCoords(stops[p]);
    }
    if (d) {
      setDestination(d);
      if (stops[d]) setDestinationCoords(stops[d]);
    }
    try {
      const raw = localStorage.getItem("rido.savedPlaces");
      if (raw) setSaved(JSON.parse(raw) as SavedPlaces);
    } catch {
      // ignore malformed storage
    }
  }, []);

  function savePlace(slot: "home" | "work", place: PlaceSuggestion) {
    const next = { ...saved, [slot]: place };
    setSaved(next);
    localStorage.setItem("rido.savedPlaces", JSON.stringify(next));
  }

  const nearby = dash.useNearbyDriversQuery(
    pickupCoords
      ? { lng: pickupCoords[0], lat: pickupCoords[1], radiusKm: 10 }
      : { lng: 0, lat: 0 },
    { skip: !pickupCoords, pollingInterval: 15000 },
  );

  const hasBothCoords = Boolean(pickupCoords && destinationCoords);
  const body: Booking = {
    pickup: pickup.trim(),
    destination: destination.trim(),
    paymentMethod: payment,
    vehicleType,
    ...(promoCode.trim() ? { promoCode: promoCode.trim() } : {}),
    ...(hasBothCoords ? { pickupCoords, destinationCoords } : {}),
  };

  function reset() {
    setQuote(null);
    setPickupErr("");
    setDestErr("");
  }

  function applyPlace(target: "pickup" | "destination", place: PlaceSuggestion) {
    if (target === "pickup") {
      setPickup(place.label);
      setPickupCoords(place.coords);
      setPinMode("destination");
    } else {
      setDestination(place.label);
      setDestinationCoords(place.coords);
    }
    reset();
  }

  function handleMapClick(
    coords: [number, number],
    mode: "pickup" | "destination",
  ) {
    const placeholder = `${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`;
    applyPlace(mode, { label: placeholder, coords });
    void reverseGeocode(coords).then((label) => {
      if (mode === "pickup") setPickup(label);
      else setDestination(label);
    });
  }

  function useCurrentGps() {
    if (!navigator.geolocation) {
      setPickupErr("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [
          Math.round(pos.coords.longitude * 100000) / 100000,
          Math.round(pos.coords.latitude * 100000) / 100000,
        ];
        handleMapClick(coords, "pickup");
      },
      () =>
        setPickupErr(
          "Could not access GPS. Allow location or click on the map.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const rawKm =
    pickupCoords && destinationCoords
      ? quickDistanceKm(pickupCoords, destinationCoords)
      : null;

  return (
    <section className={s.card}>
      <h2>Book a ride</h2>
      <div className={s.bookingStudio}>
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            let hasErr = false;
            if (!body.pickup) {
              setPickupErr("Enter a pickup address or drop a pickup pin.");
              hasErr = true;
            }
            if (!body.destination) {
              setDestErr("Enter a destination address or drop a destination pin.");
              hasErr = true;
            } else if (
              body.pickup &&
              body.pickup.toLowerCase() === body.destination.toLowerCase()
            ) {
              setDestErr("Destination must be different from pickup.");
              hasErr = true;
            }
            if (hasErr) return;
            if (quote === null) {
              const reply = await act(
                () => estimate(body).unwrap(),
                "Fare estimate locked & ready.",
              );
              if (reply) setQuote(reply.value);
            } else {
              await act(() => book(body).unwrap(), "Ride requested.");
            }
          }}
        >
          <fieldset
            disabled={est.isLoading || saving.isLoading}
            className={s.form}
          >
            <div className={s.savedRow}>
              {saved.home && (
                <button
                  type="button"
                  className={s.chipBtn}
                  onClick={() => applyPlace(pinMode, saved.home!)}
                >
                  🏠 Home
                </button>
              )}
              {saved.work && (
                <button
                  type="button"
                  className={s.chipBtn}
                  onClick={() => applyPlace(pinMode, saved.work!)}
                >
                  💼 Work
                </button>
              )}
              {pickup && pickupCoords && (
                <button
                  type="button"
                  className={s.chipBtn}
                  onClick={() =>
                    savePlace("home", { label: pickup, coords: pickupCoords })
                  }
                >
                  + Save pickup as Home
                </button>
              )}
              {destination && destinationCoords && (
                <button
                  type="button"
                  className={s.chipBtn}
                  onClick={() =>
                    savePlace("work", {
                      label: destination,
                      coords: destinationCoords,
                    })
                  }
                >
                  + Save dest as Work
                </button>
              )}
            </div>

            <AddressSearch
              label="Pickup"
              value={pickup}
              placeholder="Search Dhaka address or click map…"
              onFocusField={() => setPinMode("pickup")}
              onChangeText={(v) => {
                setPickup(v);
                setPickupCoords(stops[v]);
                reset();
              }}
              onSelectPlace={(p) => applyPlace("pickup", p)}
              onUseGps={useCurrentGps}
            />
            {pickupErr && (
              <span role="alert" className={s.fieldError}>
                {pickupErr}
              </span>
            )}

            <AddressSearch
              label="Destination"
              value={destination}
              placeholder="Where are you going?"
              onFocusField={() => setPinMode("destination")}
              onChangeText={(v) => {
                setDestination(v);
                setDestinationCoords(stops[v]);
                reset();
              }}
              onSelectPlace={(p) => applyPlace("destination", p)}
            />
            {destErr && (
              <span role="alert" className={s.fieldError}>
                {destErr}
              </span>
            )}

            {pickupCoords && nearby.data && (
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
                  "No GPS drivers within 10 km yet — request will broadcast to all online drivers."
                )}
              </div>
            )}

            <div className={s.field}>
              <span>Choose ride tier</span>
              <div className={s.tierGrid} role="radiogroup" aria-label="Ride tier">
                {TIERS.map((tier) => {
                  const preview =
                    rawKm !== null
                      ? Math.round(tier.base + tier.perKm * 1.25 * rawKm)
                      : tier.flat;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      className={`${s.tierCard} ${vehicleType === tier.id ? s.tierActive : ""}`}
                      aria-pressed={vehicleType === tier.id}
                      onClick={() => {
                        setVehicleType(tier.id);
                        reset();
                      }}
                    >
                      <strong>{tier.label}</strong>
                      <small>
                        {tier.seats} · ~{money(preview)}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={s.savedRow}>
              <Field name="Promo code (optional)">
                <input
                  maxLength={32}
                  placeholder="DHAKA20, RIDO50, WELCOME"
                  value={promoCode}
                  onChange={(e) => {
                    setPromoCode(e.target.value);
                    reset();
                  }}
                />
              </Field>
              <Field name="Payment method">
                <UiSelect
                  ariaLabel="Payment method"
                  value={payment}
                  onChange={(v) => {
                    setPayment(v);
                    reset();
                  }}
                  options={[
                    { value: "cash", label: "Cash" },
                    { value: "card", label: "Card" },
                    { value: "wallet", label: "Wallet" },
                  ]}
                />
              </Field>
            </div>

            {quote !== null && (
              <div className={s.fare}>
                <div>
                  <div>
                    Estimated fare ({VEHICLE_LABELS[quote.vehicleType]})
                  </div>
                  {quote.discount > 0 && (
                    <small>
                      Promo {quote.promoCode} applied · Saved {money(quote.discount)}
                    </small>
                  )}
                  {quote.distanceKm != null && (
                    <small>
                      {" "}
                      · ~{quote.distanceKm} km ({quote.etaMinutes} min)
                    </small>
                  )}
                </div>
                <strong>{money(quote.fare)}</strong>
              </div>
            )}

            {notice}
            <button>{quote === null ? "Calculate fare" : "Confirm & request ride"}</button>
          </fieldset>
        </form>

        <BookingMap
          pickupCoords={pickupCoords}
          destinationCoords={destinationCoords}
          pickupLabel={pickup}
          destinationLabel={destination}
          nearbyDrivers={nearby.data?.drivers}
          pinMode={pinMode}
          onPinModeChange={setPinMode}
          onMapClick={handleMapClick}
        />
      </div>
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
          {ride.vehicleType && (
            <span className={s.pill}>
              {VEHICLE_LABELS[ride.vehicleType] ?? ride.vehicleType}
            </span>
          )}
          {ride.distanceKm != null && (
            <span className={s.ratingBadge}>
              {ride.distanceKm} km away · ~{ride.etaMinutes ?? 2} min
            </span>
          )}
          {ride.discount ? (
            <span className={s.ratingBadge}>
              {ride.promoCode} (-{money(ride.discount)})
            </span>
          ) : null}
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
  const [otpInput, setOtpInput] = useState("");
  const { act, notice } = useFeedback();
  const next: Partial<Record<Status, [Status, string]>> = {
    accepted: ["picked_up", "Confirm pickup"],
    picked_up: ["in_transit", "Start trip"],
    in_transit: ["completed", "Complete trip"],
  };
  const step = next[ride.status];
  const change = (status: Status, otp?: string) =>
    act(
      () => update({ id: ride._id, status, ...(otp ? { otp } : {}) }).unwrap(),
      "Ride updated.",
    );
  const nextGuidance: Record<Status, { rider: string; driver: string }> = {
    requested: {
      rider: "Waiting for a nearby verified driver to accept your request.",
      driver: "Accept this request to head toward the pickup.",
    },
    accepted: {
      rider: "Driver is on the way. Share your 4-digit Pickup OTP when they arrive.",
      driver: "Drive to pickup and enter the rider's 4-digit OTP to confirm pickup.",
    },
    picked_up: {
      rider: "Pickup confirmed. Your driver will start the trip shortly.",
      driver: "Click Start trip once you are on the road.",
    },
    in_transit: {
      rider: "On the way to your destination. SOS and live map are active.",
      driver: "Navigate to destination and click Complete trip on arrival.",
    },
    completed: {
      rider: "Trip completed. Leave a rating from Trip details.",
      driver: "Trip completed and added to your earnings.",
    },
    cancelled: {
      rider: "Trip cancelled.",
      driver: "Trip cancelled.",
    },
  };
  const guide =
    user.role === "driver"
      ? nextGuidance[ride.status].driver
      : nextGuidance[ride.status].rider;
  return (
    <section className={s.card}>
      <div className={s.split}>
        <h2>Your active ride</h2>
        {user.role === "rider" &&
          ride.pickupOtp &&
          (ride.status === "requested" || ride.status === "accepted") && (
            <span className={s.otpBadge}>Pickup OTP · {ride.pickupOtp}</span>
          )}
      </div>
      <div className={s.nextBanner} role="status">
        <div>
          <strong>Status: {labels[ride.status]}</strong>
          <p style={{ marginTop: 4 }}>{guide}</p>
        </div>
      </div>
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
          step[0] === "picked_up" ? (
            <div className={s.otpRow}>
              <input
                className={s.otpInput}
                inputMode="numeric"
                maxLength={4}
                placeholder="4-digit OTP"
                aria-label="Rider 4-digit pickup OTP"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
              <button
                disabled={state.isLoading || otpInput.length !== 4}
                onClick={() => change("picked_up", otpInput)}
              >
                {step[1]}
              </button>
            </div>
          ) : (
            <button disabled={state.isLoading} onClick={() => change(step[0])}>
              {step[1]}
            </button>
          )
        )}
        {user.role === "driver" &&
          (ride.status === "accepted" ||
            ride.status === "picked_up" ||
            ride.status === "in_transit") && (() => {
            const toDest = ride.status !== "accepted";
            const coords = toDest ? ride.destinationCoords : ride.pickupCoords;
            const addr = toDest ? ride.destination : ride.pickup;
            const destParam = coords
              ? `${coords[1]},${coords[0]}`
              : encodeURIComponent(addr);
            return (
              <a
                className={s.navLinkBtn}
                href={`https://www.google.com/maps/dir/?api=1&destination=${destParam}&travelmode=driving`}
                target="_blank"
                rel="noreferrer"
              >
                Navigate to {toDest ? "destination" : "pickup"} (Google Maps) ↗
              </a>
            );
          })()}
        {((user.role === "rider" &&
          (ride.status === "requested" || ride.status === "accepted")) ||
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
      {q.data?.length === 0 && (
        <div className={s.emptyState}>
          <strong>Waiting for nearby ride requests</strong>
          <p>New rider requests will appear here automatically.</p>
        </div>
      )}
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
                      () =>
                        Promise.reject({
                          data: {
                            message:
                              "Geolocation unavailable. Select a Dhaka area instead.",
                          },
                        }),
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
                        () =>
                          Promise.reject({
                            data: {
                              message:
                                "Could not read GPS. Select a Dhaka area instead.",
                            },
                          }),
                        "",
                      );
                    },
                    { enableHighAccuracy: true, timeout: 10000 },
                  );
                }}
              >
                Use my GPS location
              </button>
              <div style={{ minWidth: 230 }}>
                <UiSelect
                  ariaLabel="Set driver area"
                  placeholder="Or set Dhaka area…"
                  value={hub}
                  disabled={locState.isLoading}
                  options={Object.keys(stops).map((stop) => ({
                    value: stop,
                    label: stop,
                  }))}
                  onChange={(name) => {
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
                />
              </div>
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
