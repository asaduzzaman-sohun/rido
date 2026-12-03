"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { type Ride } from "./dashboardApi";
import s from "./dashboard.module.css";

export default function RideMap({ ride }: { ride: Ride }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marks = useRef<maplibregl.Marker[]>([]);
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
      instance.fitBounds(bounds, { padding: 40, maxZoom: 15, duration: 0 });
  }, [ride]);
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
