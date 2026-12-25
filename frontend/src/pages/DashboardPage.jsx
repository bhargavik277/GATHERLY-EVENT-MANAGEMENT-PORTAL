import { Link } from 'react-router-dom';
import { CalendarDays, Compass, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import Card from '../components/ui/Card.jsx';

const ROLE_SUMMARIES = {
  ATTENDEE: {
    heading: 'Attendee workspace',
    description: 'Discover upcoming events, manage your registrations, and view your profile.',
    icon: UserCheck,
  },
  ORGANIZER: {
    heading: 'Organizer workspace',
    description:
      'Manage your event listings, publish schedules, track registrations, and review event analytics.',
    icon: CalendarDays,
  },
  ADMIN: {
    heading: 'Administrator workspace',
    description:
      'Oversee platform users, categories, events, and registrations from the admin console.',
    icon: ShieldCheck,
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const roleInfo = ROLE_SUMMARIES[user?.role] || ROLE_SUMMARIES.ATTENDEE;
  const Icon = roleInfo.icon;

  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-200">
            <Icon className="h-3.5 w-3.5" />
            {user?.role}
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
            Welcome, {user?.full_name}
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">{roleInfo.description}</p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Card className="p-6">
            <Compass className="h-5 w-5 text-violet-400" />
            <h2 className="mt-4 font-display text-base font-bold text-white">Explore events</h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Browse published events from the live Gatherly catalog.
            </p>
            <Link
              to="/events"
              className="mt-4 inline-block text-sm font-semibold text-violet-400 hover:text-violet-300"
            >
              Open event discovery →
            </Link>
          </Card>

          <Card className="p-6">
            <UserCheck className="h-5 w-5 text-blue-400" />
            <h2 className="mt-4 font-display text-base font-bold text-white">Your profile</h2>
            <p className="mt-1.5 text-sm text-slate-400">
              View your account details, assigned role, and active status.
            </p>
            <Link
              to="/profile"
              className="mt-4 inline-block text-sm font-semibold text-blue-400 hover:text-blue-300"
            >
              View profile →
            </Link>
          </Card>
        </div>
      </section>
    </AppShell>
  );
}
