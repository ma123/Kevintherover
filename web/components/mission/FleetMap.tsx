"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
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
  className = "h-64 lg:h-72",
}: {
  markers: MapMarker[];
  trail: [number, number][];
  pins?: RoutePin[];
  fitRoute?: boolean;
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
