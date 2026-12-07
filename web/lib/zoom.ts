/**
 * Digital zoom for the stage video. The view is a scale plus an offset, both applied
 * with CSS as `scale(z) translate(x%, y%)`. Offsets are fractions of the element's
 * width and height, measured before scaling.
 */

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
/** One button press or key press. */
export const ZOOM_STEP = 1.25;

export type ZoomView = { z: number; x: number; y: number };

export const ZOOM_RESET: ZoomView = { z: 1, x: 0, y: 0 };

function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return ZOOM_MIN;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

/** How far the picture may slide before an edge shows: (z - 1) / 2z of the element. */
function maxOffset(z: number): number {
  return (z - 1) / (2 * z);
}

function clampOffset(value: number, z: number): number {
  const limit = maxOffset(z);
  if (!Number.isFinite(value)) return 0;
  return Math.min(limit, Math.max(-limit, value));
}

export function clampView(view: ZoomView): ZoomView {
  const z = clampZoom(view.z);
  // Snap tiny leftovers back to exactly 1, so "1.0×" really is the whole picture.
  if (z < 1.01) return ZOOM_RESET;
  return { z, x: clampOffset(view.x, z), y: clampOffset(view.y, z) };
}

/**
 * Zoom to `nextZ`, keeping the point under (fx, fy) still. fx and fy are the pointer's
 * position from the element's centre, as fractions of its size (-0.5 to 0.5).
 */
export function zoomAt(view: ZoomView, nextZ: number, fx = 0, fy = 0): ZoomView {
  const z = clampZoom(nextZ);
  if (z === view.z) return clampView(view);
  return clampView({
    z,
    x: fx / z - fx / view.z + view.x,
    y: fy / z - fy / view.z + view.y,
  });
}

/** Slide the picture by a pointer move of (dx, dy), as fractions of the element's size. */
export function panBy(view: ZoomView, dx: number, dy: number): ZoomView {
  return clampView({ z: view.z, x: view.x + dx / view.z, y: view.y + dy / view.z });
}

export function zoomLabel(z: number): string {
  return `${clampZoom(z).toFixed(1)}×`;
}

export function zoomTransform(view: ZoomView): string | undefined {
  if (view.z === 1) return undefined;
  return `scale(${view.z}) translate(${(view.x * 100).toFixed(3)}%, ${(view.y * 100).toFixed(3)}%)`;
}
