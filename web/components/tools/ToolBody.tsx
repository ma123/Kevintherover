"use client";

import type { ComponentType } from "react";
import { BreakdownGuess } from "./BreakdownGuess";
import {
  ArrivalEstimator,
  BatteryRuntime,
  BuildYourOwn,
  DriverPicker,
  MobileData,
  PartsList,
  PhoneCheck,
  VideoDelay,
  VoltageDivider,
  WheelSpeed,
} from "./Calculators";

const bodies: Record<string, ComponentType> = {
  "robot-battery-runtime-calculator": BatteryRuntime,
  "robot-speed-from-wheel-size": WheelSpeed,
  "video-delay-stopping-distance": VideoDelay,
  "arduino-battery-voltage-divider": VoltageDivider,
  "motor-driver-fuse-and-wire-picker": DriverPicker,
  "robot-mobile-data-calculator": MobileData,
  "is-my-old-phone-good-enough": PhoneCheck,
  "phone-robot-parts-list": PartsList,
  "build-your-own-kevin": BuildYourOwn,
  "when-will-kevin-arrive": ArrivalEstimator,
  "where-will-kevin-break-down": BreakdownGuess,
};

export function ToolBody({ slug }: { slug: string }) {
  const Body = bodies[slug];
  return Body ? <Body /> : null;
}

export const toolBodySlugs = Object.keys(bodies);
