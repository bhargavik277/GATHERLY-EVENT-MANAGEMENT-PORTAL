import { Loader2 } from 'lucide-react';

export default function Spinner({ label = 'Loading...', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2.5 text-sm text-slate-400 ${className}`}
    >
      <Loader2 className="h-4.5 w-4.5 animate-spin text-violet-400" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
