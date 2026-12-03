"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { NearbyDriver } from "./dashboardApi";
import s from "./dashboard.module.css";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}

interface BookingMapProps {
  pickupCoords?: [number, number];
  destinationCoords?: [number, number];
  pickupLabel?: string;
  destinationLabel?: string;
  nearbyDrivers?: NearbyDriver[];
  pinMode: "pickup" | "destination";
  onPinModeChange: (mode: "pickup" | "destination") => void;
  onMapClick: (coords: [number, number], mode: "pickup" | "destination") => void;
}

const ROUTE_SOURCE = "rido-route";
const ROUTE_LAYER = "rido-route-line";

async function fetchRoadRoute(
  a: [number, number],
  b: [number, number],
  signal: AbortSignal,
): Promise<[number, number][]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [a, b];
    const json = (await res.json()) as {
      routes?: { geometry?: { coordinates?: [number, number][] } }[];
    };
    const coords = json.routes?.[0]?.geometry?.coordinates;
    return coords && coords.length >= 2 ? coords : [a, b];
  } catch {
    return [a, b];
  }
}

export default function BookingMap({
  pickupCoords,
  destinationCoords,
  pickupLabel,
  destinationLabel,
  nearbyDrivers = [],
  pinMode,
  onPinModeChange,
  onMapClick,
}: BookingMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const pinModeRef = useRef(pinMode);
  const onMapClickRef = useRef(onMapClick);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  pinModeRef.current = pinMode;
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!container.current) return;
    try {
      const instance = new maplibregl.Map({
        container: container.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tileSize: 256,
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            },
          },
          layers: [{ id: "basemap", type: "raster", source: "osm" }],
        },
        center: [90.3995, 23.7772],
        zoom: 12,
      });
      instance.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
      );
      instance.on("load", () => setReady(true));
      instance.on("click", (e) => {
        onMapClickRef.current(
          [
            Math.round(e.lngLat.lng * 100000) / 100000,
            Math.round(e.lngLat.lat * 100000) / 100000,
          ],
          pinModeRef.current,
        );
      });
      instance.on("error", () => setFailed(true));
      map.current = instance;
    } catch {
      setFailed(true);
    }
    return () => {
      markers.current.forEach((m) => m.remove());
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;

    markers.current.forEach((m) => m.remove());
    markers.current = [];

    const bounds = new maplibregl.LngLatBounds();
    const addMarker = (
      coords: [number, number] | undefined,
      label: string,
      color: string,
    ) => {
      if (!coords || coords.length !== 2) return;
      bounds.extend(coords);
      markers.current.push(
        new maplibregl.Marker({ color })
          .setLngLat(coords)
          .setPopup(new maplibregl.Popup({ offset: 18 }).setText(label))
          .addTo(instance),
      );
    };

    addMarker(pickupCoords, pickupLabel || "Pickup", "#116346");
    addMarker(destinationCoords, destinationLabel || "Destination", "#dc6a37");

    for (const d of nearbyDrivers) {
      if (d.location) {
        const rating = d.ratingCount ? ` ★ ${d.ratingAvg.toFixed(1)}` : "";
        addMarker(
          [d.location.lng, d.location.lat],
          `${d.name} (${d.vehicle || "Car"})${rating} · ~${d.etaMinutes} min`,
          "#2855c9",
        );
      }
    }

    if (!bounds.isEmpty()) {
      instance.fitBounds(bounds, { padding: 52, maxZoom: 15, duration: 400 });
    }
  }, [pickupCoords, destinationCoords, pickupLabel, destinationLabel, nearbyDrivers]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;

    const clearRoute = () => {
      if (instance.getLayer(ROUTE_LAYER)) instance.removeLayer(ROUTE_LAYER);
      if (instance.getSource(ROUTE_SOURCE)) instance.removeSource(ROUTE_SOURCE);
    };

    if (!pickupCoords || !destinationCoords) {
      clearRoute();
      return;
    }

    const controller = new AbortController();
    void fetchRoadRoute(pickupCoords, destinationCoords, controller.signal).then(
      (line) => {
        if (controller.signal.aborted || !map.current) return;
        const geojson = {
          type: "Feature" as const,
          properties: {},
          geometry: {
            type: "LineString" as const,
            coordinates: line,
          },
        };
        const existing = instance.getSource(ROUTE_SOURCE) as
          | maplibregl.GeoJSONSource
          | undefined;
        if (existing) {
          existing.setData(geojson);
        } else {
          instance.addSource(ROUTE_SOURCE, { type: "geojson", data: geojson });
          instance.addLayer({
            id: ROUTE_LAYER,
            type: "line",
            source: ROUTE_SOURCE,
            layout: { "line-join": "round", "line-cap": "round" },
            paint: {
              "line-color": "#116346",
              "line-width": 4.5,
              "line-opacity": 0.88,
            },
          });
        }
      },
    );

    return () => controller.abort();
  }, [pickupCoords, destinationCoords, ready]);

  return (
    <div className={s.bookingMapWrap}>
      <div className={s.mapToolbar}>
        <button
          type="button"
          className={pinMode === "pickup" ? s.pinBtnActive : s.subtle}
          onClick={() => onPinModeChange("pickup")}
        >
          ● Drop Pickup Pin
        </button>
        <button
          type="button"
          className={pinMode === "destination" ? s.pinBtnDestActive : s.subtle}
          onClick={() => onPinModeChange("destination")}
        >
          ● Drop Destination Pin
        </button>
      </div>
      <div
        aria-label="Interactive Dhaka booking map. Click anywhere to set a pin."
        className={s.bookingMap}
        ref={container}
      />
      <small className={s.mapHint}>
        Click anywhere on the map to set your{" "}
        <strong>{pinMode === "pickup" ? "pickup" : "destination"}</strong> pin.
        Green = Pickup · Orange = Destination · Blue = Nearby Drivers.
      </small>
      {failed && (
        <p role="status" className={s.error}>
          Map tiles could not load. You can still type addresses or choose a
          Dhaka hub on the left.
        </p>
      )}
    </div>
  );
}
