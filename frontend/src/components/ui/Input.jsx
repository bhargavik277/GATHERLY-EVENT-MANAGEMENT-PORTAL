export default function Input({ className = '', hasError = false, ...props }) {
  return (
    <input
      className={`input-shell w-full rounded-lg border bg-[#0B0F1C] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 hover:border-white/[0.2] focus:border-violet-500 focus:bg-[#0C1122] focus:outline-none focus:ring-4 focus:ring-violet-500/15 disabled:cursor-not-allowed disabled:opacity-60 ${
        hasError
          ? 'border-red-500/70 focus:border-red-400 focus:ring-red-500/15'
          : 'border-white/[0.12]'
      } ${className}`}
      {...props}
    />
  );
}
