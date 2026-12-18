"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarker = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  heading: number;
  selected: boolean;
  online: boolean;
};

function arrowIcon(marker: MapMarker) {
  const fill = !marker.online ? "#141414" : marker.selected ? "#F2C14E" : "#2E5E3E";
  const stroke = marker.selected ? "#141414" : "#F4EFE4";
  return L.divIcon({
    className: "kevin-marker",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style="display:block;transform:rotate(${marker.heading}deg)"><path d="M14 2 L24 24 L14 18 L4 24 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/></svg>`,
  });
}

function Frame({ points, fitKey }: { points: [number, number][]; fitKey: string }) {
  const map = useMap();
  const pointsRef = useRef(points);
  pointsRef.current = points;
  useEffect(() => {
    const current = pointsRef.current;
    if (current.length === 0) return;
    if (current.length === 1) {
      map.setView(current[0], 16);
      return;
    }
    map.fitBounds(current, { padding: [24, 24], maxZoom: 17 });
  }, [map, fitKey]);
  return null;
}

/** Points being planned or driven. next: the one Kevin drives to, from 1; 0 when he does not. */
export type RoutePlan = {
  points: { lat: number; lon: number }[];
  next: number;
  /** Where Kevin stands: the line starts there. */
  from: [number, number] | null;
  /** Set while planning: a tap on the map adds a point. */
  onAdd: ((lat: number, lon: number) => void) | null;
};

function pointIcon(number: number, next: number) {
  const done = next > 0 && number < next;
  const fill = done ? "#8a857a" : number === next ? "#C8743A" : "#F2C14E";
  return L.divIcon({
    className: "kevin-point",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<span style="display:flex;width:26px;height:26px;align-items:center;justify-content:center;border:2px solid #141414;border-radius:50%;background:${fill};color:#141414;font:600 13px/1 sans-serif">${number}</span>`,
  });
}

function PlanLayer({ plan }: { plan: RoutePlan }) {
  const map = useMapEvents({
    click: (event) => plan.onAdd?.(event.latlng.lat, event.latlng.lng),
  });
  const planning = plan.onAdd !== null;
  const fromRef = useRef(plan.from);
  fromRef.current = plan.from;
  useEffect(() => {
    map.getContainer().style.cursor = planning ? "crosshair" : "";
    // The map grows for planning; Leaflet has to measure it again.
    map.invalidateSize();
    // Close enough to tell a path from the ditch next to it.
    if (planning && fromRef.current) map.setView(fromRef.current, Math.max(map.getZoom(), 18));
  }, [map, planning]);
  const ahead = plan.points.slice(Math.max(0, plan.next - 1)).map((point) => [point.lat, point.lon] as [number, number]);
  const line = plan.from && (planning || plan.next > 0) ? [plan.from, ...ahead] : ahead;
  return (
    <>
      {line.length > 1 ? (
        <Polyline positions={line} interactive={false} pathOptions={{ color: "#141414", weight: 3, dashArray: "6 6" }} />
      ) : null}
      {plan.points.map((point, index) => (
        <Marker
          key={index}
          position={[point.lat, point.lon]}
          icon={pointIcon(index + 1, plan.next)}
          interactive={false}
          keyboard={false}
        />
      ))}
    </>
  );
}

/** A spot on a recorded route: where the link dropped, or where the route starts and ends. */
export type RoutePin = { lat: number; lon: number; label: string; kind: "drop" | "start" | "end" };

const pinStyle: Record<RoutePin["kind"], { color: string; fillColor: string; radius: number }> = {
  drop: { color: "#141414", fillColor: "#C8743A", radius: 7 },
  start: { color: "#141414", fillColor: "#F4EFE4", radius: 6 },
  end: { color: "#141414", fillColor: "#141414", radius: 6 },
};

/**
 * Mission control's live map, and the trip pages' route map. With `fitRoute` the view
 * frames the whole trail instead of the robots.
 */
export function FleetMap({
  markers,
  trail,
  pins = [],
  fitRoute = false,
  plan,
  className = "h-56 lg:h-64",
}: {
  markers: MapMarker[];
  trail: [number, number][];
  pins?: RoutePin[];
  fitRoute?: boolean;
  plan?: RoutePlan;
  className?: string;
}) {
  const points = fitRoute ? trail : markers.map((marker) => [marker.lat, marker.lon] as [number, number]);
  const fitKey = fitRoute ? `route:${trail.length}` : markers.map((marker) => marker.id).join("|");
  return (
    // isolate + z-0: Leaflet panes use z-index 400+, which would otherwise paint over the sticky header.
    <div className={`relative isolate z-0 overflow-hidden ${className}`}>
      <MapContainer
        center={[48.6, 19.5]}
        zoom={7}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Frame points={points} fitKey={fitKey} />
        {trail.length > 1 ? (
          <Polyline positions={trail} pathOptions={{ color: "#2E5E3E", weight: 4 }} />
        ) : null}
        {pins.map((pin, index) => (
          <CircleMarker
            key={`${pin.kind}-${index}`}
            center={[pin.lat, pin.lon]}
            radius={pinStyle[pin.kind].radius}
            pathOptions={{ ...pinStyle[pin.kind], weight: 2, fillOpacity: 1 }}
          >
            <Tooltip>{pin.label}</Tooltip>
          </CircleMarker>
        ))}
        {plan ? <PlanLayer plan={plan} /> : null}
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lon]}
            icon={arrowIcon(marker)}
            title={marker.name}
          />
        ))}
      </MapContainer>
    </div>
  );
}
