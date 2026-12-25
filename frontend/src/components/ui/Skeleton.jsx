export default function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`relative animate-pulse overflow-hidden rounded-lg bg-white/[0.06] ${className}`}
    >
      <div className="shimmer-layer absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.09] to-transparent" />
    </div>
  );
}
