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
import {
  BatteryPack,
  EncoderOdometry,
  GearRatio,
  LatencyBudget,
  ObstacleClearance,
  PrintWeight,
  RegulatorHeat,
  SlopeClimb,
  SolarCharge,
  TipOver,
  TurnRadius,
} from "./RobotCalculators";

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
  "skid-steer-turn-radius-calculator": TurnRadius,
  "robot-slope-torque-calculator": SlopeClimb,
  "robot-gear-ratio-calculator": GearRatio,
  "robot-tip-over-angle-calculator": TipOver,
  "robot-obstacle-clearance-calculator": ObstacleClearance,
  "wheel-encoder-odometry-calculator": EncoderOdometry,
  "robot-latency-budget-calculator": LatencyBudget,
  "linear-regulator-heat-calculator": RegulatorHeat,
  "robot-battery-pack-builder": BatteryPack,
  "3d-print-weight-and-cost-calculator": PrintWeight,
  "solar-panel-robot-range-calculator": SolarCharge,
  "when-will-kevin-arrive": ArrivalEstimator,
  "where-will-kevin-break-down": BreakdownGuess,
};

export function ToolBody({ slug }: { slug: string }) {
  const Body = bodies[slug];
  return Body ? <Body /> : null;
}

export const toolBodySlugs = Object.keys(bodies);
