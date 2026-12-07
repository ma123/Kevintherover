type KevinProps = {
  className?: string;
  /** Hide from assistive tech when the nearby heading already names Kevin. */
  decorative?: boolean;
};

/**
 * Kevin: a phone with a face, riding a small 3D-printed body on two wheels.
 * Same look as the pairing screen in mission control: thick ink frame,
 * mint screen, small eyes, and a field-green offset shadow.
 */
export function Kevin({ className, decorative = false }: KevinProps) {
  return (
    <svg
      viewBox="0 0 280 260"
      className={className}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : "Kevin, a smiling phone riding a small body on two wheels"}
    >
      {/* Offset shadows */}
      <rect x="106" y="30" width="100" height="150" rx="22" fill="#2E5E3E" />
      <rect x="46" y="176" width="212" height="34" rx="9" fill="#2E5E3E" />

      {/* Phone */}
      <rect x="96" y="20" width="100" height="150" rx="22" fill="#141414" />
      <rect x="107" y="31" width="78" height="128" rx="13" fill="#9FE3C9" />
      <rect x="127" y="78" width="9" height="15" rx="4.5" fill="#141414" />
      <rect x="156" y="78" width="9" height="15" rx="4.5" fill="#141414" />
      <path
        d="M126 108 Q146 124 166 108"
        fill="none"
        stroke="#141414"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Plank */}
      <rect x="36" y="166" width="212" height="34" rx="9" fill="#C8743A" stroke="#141414" strokeWidth="4" />

      {/* Wheels */}
      <circle cx="82" cy="210" r="30" fill="#141414" />
      <circle cx="204" cy="210" r="30" fill="#141414" />
      <circle cx="82" cy="210" r="10" fill="#F4EFE4" />
      <circle cx="204" cy="210" r="10" fill="#F4EFE4" />
    </svg>
  );
}
