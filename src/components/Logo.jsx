export default function Logo({ light = false }) {
  return (
    <div className={`logo ${light ? 'light' : ''}`}>
      <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? '#F2F6F0' : '#123B33'} />
        <rect x="14" y="40" width="36" height="8" rx="4" fill="#2F9E5B" opacity=".35" />
        <rect x="14" y="40" width="24" height="8" rx="4" fill="#F0A12E" />
        <circle cx="32" cy="24" r="11" fill="none" stroke={light ? '#123B33' : '#F2F6F0'} strokeWidth="4" />
        <path d="M32 18v6l4 3" fill="none" stroke={light ? '#123B33' : '#F2F6F0'} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <span>Control de<br />vencimiento</span>
    </div>
  )
}
