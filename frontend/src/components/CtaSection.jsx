import { ArrowUpRight } from 'lucide-react';

export default function CtaSection() {
  return (
    <section id="get-started" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-br from-[#131A2F] via-[#0E1322] to-[#0B1224] px-6 py-14 text-center sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[90px]"
        />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Ready to host events without the operational friction?
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Gatherly brings event discovery, registration, organizer workflows, and platform
            administration together in one reliable portal. Create an account to start exploring
            or managing events.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="#discover"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
            >
              Preview Event Catalog
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-lg border border-white/12 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/5"
            >
              Review Capabilities
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
