export default function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-[#0E1322] shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}
