import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampView, panBy, ZOOM_MAX, ZOOM_RESET, zoomAt, zoomLabel, zoomTransform } from "./zoom.ts";

/** Where a point of the picture lands on screen: s = z * (p + offset). */
function screenOf(view: { z: number; x: number; y: number }, px: number, py: number) {
  return [view.z * (px + view.x), view.z * (py + view.y)];
}

describe("stage zoom", () => {
  it("stays between 1× and the maximum", () => {
    assert.deepEqual(zoomAt(ZOOM_RESET, 0.5), ZOOM_RESET);
    assert.equal(zoomAt(ZOOM_RESET, 99).z, ZOOM_MAX);
    assert.deepEqual(clampView({ z: Number.NaN, x: 3, y: 3 }), ZOOM_RESET);
  });

  it("keeps the point under the pointer still", () => {
    const start = zoomAt(ZOOM_RESET, 2, 0.2, -0.1);
    // The picture point that was under (0.2, -0.1) at 1× is still there at 2×.
    const [sx, sy] = screenOf(start, 0.2, -0.1);
    assert.ok(Math.abs(sx - 0.2) < 1e-9);
    assert.ok(Math.abs(sy + 0.1) < 1e-9);
  });

  it("never slides an edge into view", () => {
    const view = panBy(zoomAt(ZOOM_RESET, 2), 5, -5);
    assert.equal(view.x, 0.25);
    assert.equal(view.y, -0.25);
    // Zooming back out pulls the offset in with it.
    const out = zoomAt(view, 1.25);
    assert.ok(Math.abs(out.x) <= 0.1 + 1e-9);
    assert.deepEqual(zoomAt(view, 1), ZOOM_RESET);
  });

  it("labels and styles the view", () => {
    assert.equal(zoomLabel(1), "1.0×");
    assert.equal(zoomLabel(2.5), "2.5×");
    assert.equal(zoomTransform(ZOOM_RESET), undefined);
    assert.equal(zoomTransform({ z: 2, x: 0.1, y: 0 }), "scale(2) translate(10.000%, 0.000%)");
  });
});
