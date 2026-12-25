import { CalendarDays } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-[#060911]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5 text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500">
                <CalendarDays className="h-4 w-4 text-white" strokeWidth={2.2} />
              </span>
              <span className="font-display text-base font-bold tracking-tight">Gatherly</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              A modern event management portal built for seamless discovery, reliable registration,
              and effortless organizer operations.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 text-sm">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Platform
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li>
                  <a href="#discover" className="transition-colors hover:text-white">
                    Event Discovery
                  </a>
                </li>
                <li>
                  <a href="#features" className="transition-colors hover:text-white">
                    Capabilities
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition-colors hover:text-white">
                    How it works
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Architecture
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li>React · Vite · Tailwind</li>
                <li>FastAPI · SQLAlchemy 2.x</li>
                <li>PostgreSQL · Alembic</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Gatherly. All rights reserved.</p>
          <p>Built with React, FastAPI, and PostgreSQL.</p>
        </div>
      </div>
    </footer>
  );
}
