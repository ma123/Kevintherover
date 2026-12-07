"use client";

import dynamic from "next/dynamic";
import type { RoutePin } from "@/components/mission/FleetMap";

// The same Leaflet map as mission control; Leaflet needs the browser.
const FleetMap = dynamic(() => import("@/components/mission/FleetMap").then((mod) => mod.FleetMap), {
  ssr: false,
  loading: () => <div className="h-72 bg-cream lg:h-96" />,
});

export function RouteMap({
  route,
  pins = [],
  className = "h-72 lg:h-96",
}: {
  route: [number, number][];
  pins?: RoutePin[];
  className?: string;
}) {
  if (route.length === 0) {
    return (
      <div className={`flex items-center justify-center bg-cream px-6 text-center text-sm ${className}`}>
        No GPS fix in this trip, so there is no route to draw.
      </div>
    );
  }
  return <FleetMap markers={[]} trail={route} pins={pins} fitRoute className={className} />;
}
