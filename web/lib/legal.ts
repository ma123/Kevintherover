import { contactEmail } from "./site.ts";

/**
 * Who runs the site, for the privacy note and the terms.
 * GDPR Art. 13 asks for the controller's identity: fill operatorName
 * (your full name) before this goes live. Leave empty and the pages fall
 * back to a description, which is weaker than a name.
 */
export const operatorName = "";

export const legalUpdated = "11 December 2026";

export function operatorLabel(name: string = operatorName): string {
  const trimmed = name.trim();
  return trimmed
    ? `${trimmed}, a private individual based in Slovakia`
    : "the private individual in Slovakia who runs Kevin the Rover";
}

export const legalContact = contactEmail;
