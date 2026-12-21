/**
 * What a focused element does with the driving keys. Kept apart from the DOM so it can be
 * tested without a browser.
 *
 * - `text`: the keys type into it. Nothing drives, Space types a space (Esc still stops all).
 * - `slider`: the arrows move it, so they do not drive. W/A/S/D drive and Space stops.
 * - `none`: the keys drive and Space stops, as with nothing focused.
 *
 * A range input used to count as typing, so after the speed limit was touched with the
 * mouse Space no longer stopped Kevin.
 */
export type KeyTarget = "text" | "slider" | "none";

/** Inputs whose keys do not type. */
const NOT_TYPED = new Set(["checkbox", "radio", "button", "submit", "reset", "color", "file", "image"]);

export function keyTarget(tag: string, type: string | null, editable: boolean): KeyTarget {
  if (editable) return "text";
  const name = tag.toUpperCase();
  if (name === "TEXTAREA" || name === "SELECT") return "text";
  if (name !== "INPUT") return "none";
  const kind = (type ?? "text").toLowerCase();
  if (kind === "range") return "slider";
  return NOT_TYPED.has(kind) ? "none" : "text";
}

/** The same, for an event's target. */
export function keyTargetOf(target: EventTarget | null): KeyTarget {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return "none";
  return keyTarget(target.tagName, target.getAttribute("type"), target.isContentEditable);
}
