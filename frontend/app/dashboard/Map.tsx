"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { type Ride } from "./dashboardApi";
import s from "./dashboard.module.css";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}

const ROUTE_SOURCE = "active-ride-route";
const ROUTE_LAYER = "active-ride-route-line";

export default function RideMap({ ride }: { ride: Ride }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marks = useRef<maplibregl.Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    try {
      map.current = new maplibregl.Map({
        container: container.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tileSize: 256,
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            },
          },
          layers: [{ id: "basemap", type: "raster", source: "osm" }],
        },
        center: [90.4125, 23.8103],
        zoom: 11,
      });
      map.current.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
      );
      map.current.on("load", () => setReady(true));
      map.current.on("error", () => setFailed(true));
    } catch {
      setFailed(true);
    }
    return () => {
      marks.current.forEach((marker) => marker.remove());
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    marks.current.forEach((marker) => marker.remove());
    marks.current = [];
    const bounds = new maplibregl.LngLatBounds();
    const mark = (
      coords: [number, number] | undefined,
      label: string,
      color: string,
    ) => {
      if (coords?.length !== 2) return;
      bounds.extend(coords);
      marks.current.push(
        new maplibregl.Marker({ color })
          .setLngLat(coords)
          .setPopup(new maplibregl.Popup().setText(label))
          .addTo(instance),
      );
    };
    mark(ride.pickupCoords, ride.pickup, "#116346");
    mark(ride.destinationCoords, ride.destination, "#dc6a37");
    if (
      ride.driverLocation &&
      Number.isFinite(ride.driverLocation.lng) &&
      Number.isFinite(ride.driverLocation.lat)
    )
      mark(
        [ride.driverLocation.lng, ride.driverLocation.lat],
        "Driver",
        "#304cc9",
      );
    if (!bounds.isEmpty())
      instance.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
  }, [ride]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready || !ride.pickupCoords || !ride.destinationCoords)
      return;

    const a = ride.pickupCoords;
    const b = ride.destinationCoords;
    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson`;
    void fetch(url, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { routes?: { geometry?: { coordinates?: [number, number][] } }[] } | null) => {
        if (controller.signal.aborted || !map.current) return;
        const coords = json?.routes?.[0]?.geometry?.coordinates ?? [a, b];
        const data = {
          type: "Feature" as const,
          properties: {},
          geometry: { type: "LineString" as const, coordinates: coords },
        };
        const src = instance.getSource(ROUTE_SOURCE) as
          | maplibregl.GeoJSONSource
          | undefined;
        if (src) src.setData(data);
        else {
          instance.addSource(ROUTE_SOURCE, { type: "geojson", data });
          instance.addLayer({
            id: ROUTE_LAYER,
            type: "line",
            source: ROUTE_SOURCE,
            layout: { "line-join": "round", "line-cap": "round" },
            paint: {
              "line-color": "#116346",
              "line-width": 4,
              "line-opacity": 0.85,
            },
          });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [ride.pickupCoords, ride.destinationCoords, ready]);

  return (
    <>
      <div
        aria-label="Map of your active ride"
        className={s.map}
        ref={container}
      />
      {failed && (
        <p role="status">
          The map could not load. Your ride details are available below.
        </p>
      )}
    </>
  );
}
