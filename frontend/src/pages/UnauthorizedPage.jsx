import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import AppShell from '../components/AppShell.jsx';

export default function UnauthorizedPage() {
  return (
    <AppShell>
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-300">
          <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-white">
          Access denied
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Your account does not have permission to view this page. Contact an administrator if you
          believe this is a mistake.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
          >
            Go to dashboard
          </Link>
          <Link
            to="/"
            className="rounded-lg border border-white/12 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/5"
          >
            Return home
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
