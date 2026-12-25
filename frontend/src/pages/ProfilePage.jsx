import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { fadeUp, staggerContainer } from '../lib/motion.js';
import AppShell from '../components/AppShell.jsx';
import Card from '../components/ui/Card.jsx';

export default function ProfilePage() {
  const { user } = useAuth();
  const joinedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';

  return (
    <AppShell>
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 subtle-grid-fade opacity-40"
        />
        <motion.div
          variants={staggerContainer(0.07)}
          initial="hidden"
          animate="visible"
          className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8"
        >
          <motion.div variants={fadeUp}>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white">Profile</h1>
            <p className="mt-2 text-sm text-slate-400">
              Your current Gatherly account information.
            </p>
          </motion.div>

          <motion.div variants={fadeUp}>
            <Card className="mt-8 divide-y divide-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 text-sm">
                <span className="text-slate-400">Full name</span>
                <span className="font-medium text-white">{user?.full_name}</span>
              </div>
              <div className="flex items-center justify-between px-6 py-4 text-sm">
                <span className="text-slate-400">Email</span>
                <span className="font-medium text-white">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between px-6 py-4 text-sm">
                <span className="text-slate-400">Role</span>
                <span className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-300">
                  {user?.role}
                </span>
              </div>
              <div className="flex items-center justify-between px-6 py-4 text-sm">
                <span className="text-slate-400">Status</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse"
                    aria-hidden="true"
                  />
                  {user?.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex items-center justify-between px-6 py-4 text-sm">
                <span className="text-slate-400">Member since</span>
                <span className="font-medium text-slate-200">{joinedDate}</span>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      </section>
    </AppShell>
  );
}
