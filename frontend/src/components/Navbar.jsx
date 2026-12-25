import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { EASE_OUT } from '../lib/motion.js';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Close the mobile menu after a route change.
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  const navLinks = [
    { label: 'Events', to: '/events' },
    ...(isAuthenticated && user?.role === 'ATTENDEE'
      ? [{ label: 'My Registrations', to: '/my-registrations' }]
      : []),
    ...(isAuthenticated && (user?.role === 'ORGANIZER' || user?.role === 'ADMIN')
      ? [{ label: 'Organizer', to: '/organizer/dashboard' }]
      : []),
    ...(isAuthenticated && user?.role === 'ADMIN'
      ? [{ label: 'Admin', to: '/admin/dashboard' }]
      : []),
    { label: 'Features', to: '/#features', isAnchor: true },
    ...(isAuthenticated ? [{ label: 'Dashboard', to: '/dashboard' }] : []),
  ];

  const isActiveLink = (item) => {
    if (item.isAnchor) return false;
    const path = location.pathname;
    if (item.to === '/events') return path === '/events' || path.startsWith('/events/');
    if (item.to === '/organizer/dashboard') return path.startsWith('/organizer');
    if (item.to === '/admin/dashboard') return path.startsWith('/admin');
    if (item.to === '/dashboard') return path === '/dashboard';
    return path === item.to;
  };

  const initials = user?.full_name
    ? user.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : 'U';

  return (
    <motion.header
      initial={{ y: -18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className={`sticky top-0 z-50 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300 ${
        scrolled
          ? 'border-white/[0.09] bg-[#080B14]/92 shadow-[0_18px_50px_-28px_rgba(0,0,0,0.9)]'
          : 'border-white/[0.05] bg-[#080B14]/70'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="group flex items-center gap-2.5 text-white transition-opacity hover:opacity-95"
          aria-label="Gatherly home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-900/40 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
            <CalendarDays className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Gatherly
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {navLinks.map((item) => {
            const active = isActiveLink(item);
            const baseClass = `relative py-1 text-sm font-medium transition-colors ${
              active ? 'text-white' : 'text-slate-300 hover:text-white'
            }`;

            const indicator = active && (
              <motion.span
                layoutId="navbar-active-indicator"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-violet-400 to-blue-400"
              />
            );

            return item.isAnchor ? (
              <a key={item.to} href={item.to} className={baseClass}>
                {item.label}
                {indicator}
              </a>
            ) : (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={baseClass}
              >
                {item.label}
                {indicator}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {!isAuthenticated ? (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_28px_-12px_rgba(124,92,255,0.8)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-px hover:bg-violet-500 active:translate-y-0 active:scale-[0.98]"
              >
                Get started
              </Link>
            </>
          ) : (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Open user menu"
                className="flex items-center gap-2.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-sm text-slate-200 transition-colors hover:border-white/[0.2] hover:bg-white/[0.06]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-600/25 text-xs font-bold text-violet-200">
                  {initials}
                </span>
                <span className="max-w-[120px] truncate font-medium">{user.full_name}</span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="glass-panel-strong absolute right-0 mt-2 w-56 overflow-hidden rounded-xl p-1.5 shadow-2xl shadow-black/50"
                  >
                    <div className="border-b border-white/[0.07] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
                      <p className="truncate text-xs text-slate-400">{user.email}</p>
                      <span className="mt-1.5 inline-block rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                        {user.role}
                      </span>
                    </div>
                    <div className="pt-1">
                      <Link
                        role="menuitem"
                        to="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-slate-400" />
                        Dashboard
                      </Link>
                      <Link
                        role="menuitem"
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <UserIcon className="h-4 w-4 text-slate-400" />
                        Profile
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link
                          role="menuitem"
                          to="/admin/dashboard"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-violet-200 transition-colors hover:bg-violet-500/10 hover:text-violet-100"
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          Admin Console
                        </Link>
                      )}
                      <button
                        role="menuitem"
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-[transform,background-color] duration-200 hover:bg-white/5 active:scale-95 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="overflow-hidden border-t border-white/[0.06] bg-[#0B0F1C]/95 backdrop-blur-xl md:hidden"
          >
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
              className="space-y-1 px-4 py-4"
            >
              {navLinks.map((item) => {
                const active = isActiveLink(item);
                const mobileClass = `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-violet-500/12 text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`;
                const content = (
                  <>
                    {item.label}
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-400" aria-hidden="true" />
                    )}
                  </>
                );

                return (
                  <motion.div
                    key={item.to}
                    variants={{
                      hidden: { opacity: 0, x: -8 },
                      visible: { opacity: 1, x: 0, transition: { duration: 0.22 } },
                    }}
                  >
                    {item.isAnchor ? (
                      <a href={item.to} onClick={() => setMobileOpen(false)} className={mobileClass}>
                        {content}
                      </a>
                    ) : (
                      <Link
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={mobileClass}
                      >
                        {content}
                      </Link>
                    )}
                  </motion.div>
                );
              })}

              <div className="flex flex-col gap-2 border-t border-white/[0.07] pt-3">
                {!isAuthenticated ? (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg border border-white/10 px-3 py-2.5 text-center text-sm font-medium text-slate-200 transition-colors hover:bg-white/5"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-violet-600 px-3 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-violet-500"
                    >
                      Get started
                    </Link>
                  </>
                ) : (
                  <>
                    <div className="px-3 py-1">
                      <p className="text-sm font-semibold text-white">{user.full_name}</p>
                      <p className="text-xs text-slate-400">{user.role}</p>
                    </div>
                    {user.role === 'ADMIN' && (
                      <Link
                        to="/admin/dashboard"
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg border border-violet-500/25 bg-violet-500/10 px-3 py-2.5 text-center text-sm font-medium text-violet-200 transition-colors hover:bg-violet-500/20"
                      >
                        Admin Console
                      </Link>
                    )}
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg border border-white/10 px-3 py-2.5 text-center text-sm font-medium text-slate-200 transition-colors hover:bg-white/5"
                    >
                      Profile
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-center text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20"
                    >
                      Sign out
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
