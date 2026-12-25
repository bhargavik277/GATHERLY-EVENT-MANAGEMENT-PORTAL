import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarDays, LayoutDashboard, Tags, TicketCheck, Users } from 'lucide-react';
import { EASE_OUT } from '../lib/motion.js';
import AppShell from './AppShell.jsx';

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/events', label: 'Events', icon: CalendarDays },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/registrations', label: 'Registrations', icon: TicketCheck },
];

export default function AdminLayout({ children }) {
  const location = useLocation();

  return (
    <AppShell>
      <div className="relative isolate mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 subtle-grid-fade opacity-30"
        />
        <motion.aside
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="lg:sticky lg:top-24 lg:self-start"
        >
          <p className="mb-3 hidden px-3 text-[11px] font-semibold uppercase tracking-widest text-violet-400 lg:block">
            Platform Admin
          </p>
          <nav
            aria-label="Admin navigation"
            className="mb-6 flex gap-2 overflow-x-auto border-b border-white/[0.07] pb-4 lg:mb-0 lg:flex-col lg:border-b-0 lg:border-r lg:border-white/[0.07] lg:pb-0 lg:pr-3"
          >
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `relative inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                      isActive
                        ? 'text-white'
                        : 'border border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/[0.18] hover:bg-white/[0.04] hover:text-white lg:border-transparent lg:bg-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="admin-nav-pill"
                          transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 shadow-lg shadow-violet-950/40"
                        />
                      )}
                      <Icon className="relative h-4 w-4" />
                      <span className="relative">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </motion.aside>

        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="min-w-0"
        >
          {children}
        </motion.div>
      </div>
    </AppShell>
  );
}
