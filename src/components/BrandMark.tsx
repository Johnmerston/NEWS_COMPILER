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
      <rect width="64" height="64" rx="17" fill="#d9221c" />
      <path
        d="M0 42C16 55 45 50 64 28V47C64 56.4 56.4 64 47 64H17C7.6 64 0 56.4 0 47V42Z"
        fill="#5b0b0b"
        fillOpacity="0.72"
      />
      <rect x="14" y="11" width="36" height="42" rx="5.5" fill="#f7f1e6" />
      <rect x="20" y="17" width="24" height="5.6" rx="1.6" fill="#17100f" />
      <rect x="20" y="25.6" width="24" height="3" rx="1.5" fill="#ff3b30" />
      <rect x="20" y="32" width="12" height="2.8" rx="1.4" fill="#8b776c" />
      <rect x="35" y="31.5" width="9" height="9.5" rx="2.2" fill="#ffb000" />
      <rect x="20" y="38" width="12" height="2.8" rx="1.4" fill="#8b776c" />
      <rect x="20" y="44" width="15" height="3" rx="1.5" fill="#ff3b30" />
    </svg>
  );
}
