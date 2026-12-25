import { useAuth } from '../context/AuthContext.jsx';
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
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Profile</h1>
        <p className="mt-2 text-sm text-slate-400">
          Your current Gatherly account information.
        </p>

        <Card className="mt-8 divide-y divide-white/[0.07]">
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
            <span className="font-medium text-emerald-300">
              {user?.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex items-center justify-between px-6 py-4 text-sm">
            <span className="text-slate-400">Member since</span>
            <span className="font-medium text-slate-200">{joinedDate}</span>
          </div>
        </Card>
      </section>
    </AppShell>
  );
}
