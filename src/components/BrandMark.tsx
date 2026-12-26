export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="17" fill="#f2ede3" />
      <rect x="25" y="17" width="25" height="34" rx="6" transform="rotate(8 25 17)" fill="#ff5a36" />
      <rect x="15" y="14" width="29" height="37" rx="6" fill="#0b0b0d" />
      <rect x="21" y="22" width="9" height="3.2" rx="1.6" fill="#ff5a36" />
      <rect x="21" y="29" width="17" height="4.2" rx="2" fill="#f2ede3" />
      <rect x="21" y="36.5" width="13" height="4.2" rx="2" fill="#f2ede3" opacity="0.72" />
    </svg>
  );
}
