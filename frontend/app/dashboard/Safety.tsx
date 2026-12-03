"use client";
import { useState } from "react";
import type { Ride, User } from "./dashboardApi";
import s from "./dashboard.module.css";

export default function Safety({ ride, user }: { ride: Ride; user: User }) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [link, setLink] = useState("");
  const [waiting, setWaiting] = useState(false);
  const contact = user.emergencyContact?.replace(/[^\d+]/g, "");
  function locate() {
    if (!navigator.geolocation) {
      setFeedback(
        "Location is unavailable in this browser. You can still call for help.",
      );
      return;
    }
    setWaiting(true);
    setFeedback("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setWaiting(false);
        setLink(
          "https://www.google.com/maps?q=" +
            p.coords.latitude +
            "," +
            p.coords.longitude,
        );
        setFeedback("Current location is ready to share.");
      },
      () => {
        setWaiting(false);
        setFeedback(
          "Unable to read your location. Check location permission or call for help.",
        );
      },
      { timeout: 12000, enableHighAccuracy: true },
    );
  }
  const body =
    "I need help on my Rido trip from " +
    ride.pickup +
    " to " +
    ride.destination +
    ". " +
    link;
  return (
    <aside className={s.sos}>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        SOS · Get help
      </button>
      {open && (
        <div className={s.sosPanel}>
          <h3>Ride safety</h3>
          <a href="tel:999">Call emergency services · 999 (BD)</a>
          <button className={s.subtle} disabled={waiting} onClick={locate}>
            {waiting ? "Getting location…" : "Get my current location"}
          </button>
          {contact ? (
            <a href={"sms:" + contact + "?body=" + encodeURIComponent(body)}>
              Open SMS to emergency contact
            </a>
          ) : (
            <p>Add an emergency number under Profile & safety.</p>
          )}
          {link && (
            <a
              href={
                "https://wa.me/" +
                (contact?.replace("+", "") ?? "") +
                "?text=" +
                encodeURIComponent(body)
              }
              target="_blank"
              rel="noreferrer"
            >
              Share location via WhatsApp
            </a>
          )}
          <small role="status">{feedback}</small>
        </div>
      )}
    </aside>
  );
}
