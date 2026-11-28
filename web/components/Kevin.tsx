type KevinProps = {
  className?: string;
  /** Hide from assistive tech when the nearby heading already names Kevin. */
  decorative?: boolean;
};

export function Kevin({ className, decorative = false }: KevinProps) {
  return (
    <svg
      viewBox="0 0 280 250"
      className={className}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : "Kevin, a phone on wheels"}
    >
      <line
        x1="140"
        y1="46"
        x2="140"
        y2="18"
        stroke="#141414"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="140" cy="12" r="8" fill="#141414" />
      <rect x="36" y="168" width="208" height="40" rx="10" fill="#C8743A" />
      <circle cx="78" cy="208" r="28" fill="#141414" />
      <circle cx="202" cy="208" r="28" fill="#141414" />
      <circle cx="78" cy="208" r="9" fill="#F4EFE4" />
      <circle cx="202" cy="208" r="9" fill="#F4EFE4" />
      <rect x="96" y="40" width="88" height="140" rx="14" fill="#141414" />
      <rect x="106" y="52" width="68" height="108" rx="8" fill="#9FE3C9" />
      <rect x="116" y="78" width="16" height="22" rx="5" fill="#141414" />
      <rect x="148" y="78" width="16" height="22" rx="5" fill="#141414" />
      <path
        d="M118 122 Q140 140 162 122"
        fill="none"
        stroke="#141414"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
