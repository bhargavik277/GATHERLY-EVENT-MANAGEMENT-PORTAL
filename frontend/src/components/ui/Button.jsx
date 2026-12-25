import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-violet-600 text-white shadow-[0_10px_30px_-12px_rgba(124,92,255,0.65)] hover:bg-violet-500 hover:shadow-[0_14px_34px_-12px_rgba(124,92,255,0.8)] active:bg-violet-700',
  secondary:
    'border border-white/12 bg-white/[0.04] text-slate-100 hover:border-white/25 hover:bg-white/[0.08]',
  ghost: 'text-slate-300 hover:bg-white/[0.06] hover:text-white',
  danger:
    'bg-red-600/90 text-white shadow-[0_10px_28px_-14px_rgba(239,68,68,0.7)] hover:bg-red-500 active:bg-red-700',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:pointer-events-none disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none ${VARIANTS[variant] ?? VARIANTS.primary} ${SIZES[size] ?? SIZES.md} ${className}`}
      {...props}
    >
      {isLoading && (
        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
