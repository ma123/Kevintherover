"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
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

export function FleetMap({
  markers,
  trail,
}: {
  markers: MapMarker[];
  trail: [number, number][];
}) {
  const points = markers.map((marker) => [marker.lat, marker.lon] as [number, number]);
  return (
    // isolate + z-0: Leaflet panes use z-index 400+, which would otherwise paint over the sticky header.
    <div className="relative isolate z-0 h-56 overflow-hidden lg:h-64">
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
        <Frame points={points} fitKey={markers.map((marker) => marker.id).join("|")} />
        {trail.length > 1 ? (
          <Polyline positions={trail} pathOptions={{ color: "#2E5E3E", weight: 4 }} />
        ) : null}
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
