import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  encoder,
  gearPoint,
  gearRatios,
  latencyBudget,
  obstacles,
  pack,
  printWeight,
  regulator,
  slopeDeg,
  slopePct,
  slopeTorque,
  solar,
  tipOver,
  turnRadius,
} from "./tools/physics.ts";

const close = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

describe("slope units", () => {
  it("converts percent and degrees both ways", () => {
    close(slopeDeg(100), 45);
    close(slopePct(45), 100);
    close(slopeDeg(10), 5.71);
  });
});

describe("turn radius", () => {
  it("turns an arc from two wheel speeds", () => {
    const result = turnRadius({ trackMm: 120, topSpeedCms: 40, leftPct: 100, rightPct: 50 });
    close(result.speedCms, 30);
    close(result.radiusCm, 18);
    assert.ok(result.degPerSecond < 0, "left faster means a right turn");
    assert.equal(result.kind, "arc");
  });

  it("spins on the spot, slower when four wheels skid", () => {
    const caster = turnRadius({ trackMm: 120, topSpeedCms: 40, leftPct: -50, rightPct: 50 });
    const skid = turnRadius({ trackMm: 120, topSpeedCms: 40, leftPct: -50, rightPct: 50, slipFactor: 1.4 });
    assert.equal(caster.kind, "spin");
    close(caster.radiusCm, 0);
    close(skid.fullTurnSeconds / caster.fullTurnSeconds, 1.4);
  });

  it("knows straight and stopped", () => {
    assert.equal(turnRadius({ trackMm: 120, topSpeedCms: 40, leftPct: 60, rightPct: 60 }).kind, "straight");
    assert.equal(turnRadius({ trackMm: 120, topSpeedCms: 40, leftPct: 0, rightPct: 0 }).kind, "stopped");
  });
});

describe("slope torque", () => {
  it("adds the hill and rolling resistance", () => {
    const result = slopeTorque({
      massKg: 0.8,
      slopePercent: 10,
      wheelDiameterMm: 65,
      motors: 4,
      terrain: "dry-grass",
      stallKgCm: 0.8,
    });
    close(result.forceN, 1.718, 0.005);
    close(result.torquePerMotorKgCm, 0.142, 0.002);
    assert.equal(result.verdict, "easy");
    close(result.maxSlopeGripPct, 43);
  });

  it("calls a wet hill slipping before the motors give up", () => {
    const result = slopeTorque({
      massKg: 0.8,
      slopePercent: 30,
      wheelDiameterMm: 65,
      motors: 4,
      terrain: "wet-grass",
      stallKgCm: 3,
    });
    assert.equal(result.verdict, "slipping");
  });

  it("calls a weak motor stuck", () => {
    const result = slopeTorque({
      massKg: 3,
      slopePercent: 40,
      wheelDiameterMm: 130,
      motors: 2,
      terrain: "floor",
      stallKgCm: 0.8,
    });
    assert.equal(result.verdict, "stuck");
  });
});

describe("gear ratio", () => {
  const base = {
    motorFreeRpm: 9600,
    motorStallMnm: 3,
    efficiency: 0.6,
    wheelDiameterMm: 65,
    massKg: 0.8,
    motors: 4,
    loadShare: 0.12,
  };

  it("matches a TT 1:48 on the floor with no load", () => {
    close(gearPoint({ ...base, loadShare: 0 }, 48).freeKmh, 2.45, 0.01);
  });

  it("slows down under load and stalls when overloaded", () => {
    const light = gearPoint(base, 48);
    const heavy = gearPoint({ ...base, loadShare: 2, massKg: 10 }, 48);
    assert.ok(light.kmh < light.freeKmh);
    assert.equal(heavy.kmh, 0);
    assert.ok(heavy.stallShare >= 1);
  });

  it("picks the fastest ratio that stays under half of stall", () => {
    const { best } = gearRatios({ ...base, loadShare: 0.6 });
    assert.ok(best);
    assert.ok(best.stallShare <= 0.5);
    assert.ok(gearPoint({ ...base, loadShare: 0.6 }, 20).stallShare > 0.5);
  });
});

describe("tip over", () => {
  it("combines body and phone into one centre of mass", () => {
    const result = tipOver({ bodyMassG: 450, bodyCogMm: 40, phoneMassG: 180, phoneCogMm: 110, trackMm: 130, wheelbaseMm: 110 });
    close(result.cogMm, 60);
    close(result.sideDeg, 47.29);
    close(result.minDeg, 42.51);
  });

  it("tips forward sooner when the weight sits forward", () => {
    const result = tipOver({
      bodyMassG: 450,
      bodyCogMm: 40,
      phoneMassG: 180,
      phoneCogMm: 110,
      trackMm: 130,
      wheelbaseMm: 110,
      forwardOffsetMm: 20,
    });
    assert.ok(result.forwardDeg < result.backwardDeg);
  });
});

describe("obstacles", () => {
  it("lets the belly limit a low robot", () => {
    const result = obstacles({ wheelDiameterMm: 65, clearanceMm: 15, wheelbaseMm: 110, drive: "4wd", terrain: "floor" });
    assert.equal(result.limit, "belly");
    close(result.stepMm, 15);
    close(result.breakoverDeg, 30.51);
  });

  it("gives big wheels with grip about 40 % of their diameter", () => {
    const result = obstacles({ wheelDiameterMm: 100, clearanceMm: 80, wheelbaseMm: 150, drive: "4wd", terrain: "floor" });
    close(result.stepMm, 40);
    assert.equal(result.limit, "wheels");
  });

  it("stops at a small caster", () => {
    const result = obstacles({
      wheelDiameterMm: 100,
      clearanceMm: 80,
      wheelbaseMm: 150,
      drive: "2wd-caster",
      casterMm: 20,
      terrain: "floor",
    });
    assert.equal(result.limit, "caster");
    close(result.stepMm, 5);
  });
});

describe("encoder", () => {
  it("counts ticks per wheel turn and the drift", () => {
    const result = encoder({
      pulsesPerRev: 11,
      edges: 2,
      gearRatio: 48,
      wheelDiameterMm: 65,
      diameterErrorPct: 2,
      slipPct: 5,
      distanceKm: 3.9,
      speedKmh: 1.5,
    });
    assert.equal(result.ticksPerWheelRev, 1056);
    close(result.mmPerTick, 0.193, 0.001);
    close(result.errorM, 273);
  });

  it("has no resolution without pulses", () => {
    const result = encoder({ pulsesPerRev: 0, edges: 1, gearRatio: 48, wheelDiameterMm: 65, diameterErrorPct: 0, slipPct: 0, distanceKm: 1, speedKmh: 1 });
    assert.equal(result.mmPerTick, Infinity);
    assert.equal(result.ticksPerSecond, 0);
  });
});

describe("latency budget", () => {
  it("adds every stage of the loop", () => {
    const result = latencyBudget({
      cameraMs: 33,
      encodeMs: 30,
      link: "lte",
      decodeMs: 50,
      reactionMs: 250,
      bluetoothMs: 30,
      boardMs: 10,
      speedKmh: 3.6,
    });
    assert.equal(result.totalMs, 573);
    assert.equal(result.pictureMs, 238);
    close(result.blindCm, 57.3);
  });
});

describe("regulator", () => {
  it("turns the voltage drop into heat", () => {
    const result = regulator({ vinV: 8.4, voutV: 5, currentMa: 150, thetaJa: 90, ambientC: 25 });
    close(result.linearHeatW, 0.51);
    close(result.junctionC, 70.9);
    assert.equal(result.linearOk, true);
    assert.ok(result.buckInputMa < result.linearInputMa);
  });

  it("flags a hot regulator and too little headroom", () => {
    assert.equal(regulator({ vinV: 12, voutV: 5, currentMa: 300, thetaJa: 90, ambientC: 25 }).linearOk, false);
    assert.equal(regulator({ vinV: 5.5, voutV: 5, currentMa: 100, thetaJa: 90, ambientC: 25 }).headroomOk, false);
  });
});

describe("battery pack", () => {
  it("adds cells in series and parallel", () => {
    const result = pack({ cell: "18650", series: 2, parallel: 2, runningA: 1, stallA: 6, brownoutV: 5 });
    close(result.nominalV, 7.2);
    assert.equal(result.mah, 5000);
    close(result.wh, 36);
    close(result.resistanceOhm, 0.05);
    close(result.stallV, 6.9);
    assert.equal(result.brownout, false);
  });

  it("warns when a stall on an empty pack browns out the board", () => {
    assert.equal(pack({ cell: "18650", series: 2, parallel: 1, runningA: 1, stallA: 6, brownoutV: 6 }).brownout, true);
    assert.equal(pack({ cell: "alkaline-aa", series: 4, parallel: 1, runningA: 2, stallA: 4, brownoutV: 4 }).runningOk, false);
  });
});

describe("3D print", () => {
  it("weighs shell plus infill", () => {
    const result = printWeight({ volumeCm3: 120, infillPct: 20, shellPct: 30, material: "pla", eurPerKg: 20, gramsPerHour: 12 });
    close(result.filledShare, 0.44);
    close(result.grams, 65.47);
    close(result.eur, 1.31);
    close(result.metres, 21.95, 0.05);
  });
});

describe("solar", () => {
  it("turns a panel and a month into kilometres", () => {
    const result = solar({ panelW: 6, month: 4, packV: 7.4, drivingA: 1.06, speedKmh: 1.5, packWh: 18 });
    close(result.whPerDay, 16.92);
    close(result.whPerKm, 5.23);
    close(result.kmPerDay, 3.24);
  });

  it("gets nothing from no panel", () => {
    const result = solar({ panelW: 0, month: 11, packV: 7.4, drivingA: 1, speedKmh: 1.5, packWh: 18 });
    assert.equal(result.kmPerDay, 0);
    assert.equal(result.daysToFill, Infinity);
  });
});
