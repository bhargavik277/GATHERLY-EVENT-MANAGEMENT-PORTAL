export default function RegistrationStatusBadge({ status }) {
  if (status === 'CONFIRMED') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
        Confirmed
      </span>
    );
  }
  if (status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center rounded-md border border-slate-500/30 bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
        Cancelled
      </span>
    );
  }
  return null;
}
