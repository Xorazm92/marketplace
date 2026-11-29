// INBOLA belgisi: sariq "yogʻoch kubik" ichida "i" (app/icon.svg bilan bir xil chizma).
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="8" y="8" width="52" height="52" rx="12" fill="#1d2440" />
      <rect x="3" y="3" width="52" height="52" rx="12" fill="#ffc93c" stroke="#1d2440" strokeWidth="4" />
      <circle cx="29" cy="17" r="5.5" fill="#1d2440" />
      <rect x="24" y="26" width="10" height="21" rx="5" fill="#1d2440" />
    </svg>
  );
}
