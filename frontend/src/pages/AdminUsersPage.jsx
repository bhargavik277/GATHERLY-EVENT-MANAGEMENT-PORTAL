import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { adminApi } from '../lib/apiClient.js';
import { useDialogFocus } from '../lib/useDialogFocus.js';
import { useAuth } from '../context/AuthContext.jsx';
import AdminLayout from '../components/AdminLayout.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const PAGE_SIZE = 15;
const ROLES = ['ADMIN', 'ORGANIZER', 'ATTENDEE'];

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const [detailUser, setDetailUser] = useState(null);
  const [roleDraft, setRoleDraft] = useState('');
  const [roleTarget, setRoleTarget] = useState(null);
  const [isRoleUpdating, setIsRoleUpdating] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await adminApi.listUsers({
        page,
        page_size: PAGE_SIZE,
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter,
      });
      setUsers(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.total_pages ?? 0);
    } catch (err) {
      setError(err?.message || 'Unable to load users.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleConfirmToggle = async () => {
    if (!toggleTarget || isUpdating) return;
    setIsUpdating(true);
    setFeedback(null);
    const nextActive = !toggleTarget.is_active;
    try {
      const updated = await adminApi.updateUser(toggleTarget.id, { is_active: nextActive });
      setToggleTarget(null);
      if (detailUser?.id === toggleTarget.id) {
        setDetailUser(updated);
      }
      setFeedback({
        type: 'success',
        message: `Account ${nextActive ? 'activated' : 'deactivated'} successfully.`,
      });
      await loadUsers();
    } catch (err) {
      setToggleTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update user account.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmRole = async () => {
    if (!roleTarget || isRoleUpdating) return;
    setIsRoleUpdating(true);
    setFeedback(null);
    try {
      const updated = await adminApi.updateUser(roleTarget.user.id, { role: roleTarget.role });
      setRoleTarget(null);
      if (detailUser?.id === updated.id) {
        setDetailUser(updated);
        setRoleDraft(updated.role);
      }
      setFeedback({ type: 'success', message: 'User role updated successfully.' });
      await loadUsers();
    } catch (err) {
      setRoleTarget(null);
      setFeedback({ type: 'error', message: err?.message || 'Unable to update user role.' });
    } finally {
      setIsRoleUpdating(false);
    }
  };

  const openDetails = (user) => {
    setDetailUser(user);
    setRoleDraft(user.role);
  };
  const detailDialogRef = useDialogFocus(Boolean(detailUser), () => setDetailUser(null));

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
      >
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Users</h1>
        <p className="mt-2 text-sm text-slate-400">
          Search, filter, inspect, and manage platform accounts ({total} total).
        </p>
      </motion.div>
      <div className="mt-6 grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-white/[0.1] bg-[#0E1322] py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none sm:col-span-3"
        >
          <option value="">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="ORGANIZER">Organizer</option>
          <option value="ATTENDEE">Attendee</option>
        </select>
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-white/[0.1] bg-[#0E1322] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-500 focus:outline-none sm:col-span-3"
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-200'
              : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <Card className="mt-6 overflow-hidden p-5">
        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <ErrorState title="Could not load users" message={error} onRetry={loadUsers} />
        )}

        {!isLoading && !error && users.length === 0 && (
          <EmptyState
            title="No matching users"
            description="Try adjusting your search or filter selections."
          />
        )}

        {!isLoading && !error && users.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 pr-4 font-medium">User</th>
                    <th className="py-3 pr-4 font-medium">Role</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">Joined</th>
                    <th className="py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {users.map((u) => {
                    const isSelf = currentAdmin?.id === u.id;
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-white">{u.full_name}</p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              u.is_active
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                : 'border-slate-500/30 bg-slate-500/15 text-slate-300'
                            }`}
                          >
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-400">
                          {new Date(u.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button variant="secondary" size="sm" onClick={() => openDetails(u)}>
                              Details
                            </Button>
                            <Button
                              variant={u.is_active ? 'danger' : 'secondary'}
                              size="sm"
                              disabled={isSelf && u.is_active}
                              title={
                                isSelf && u.is_active
                                  ? 'You cannot deactivate your own account.'
                                  : undefined
                              }
                              onClick={() => setToggleTarget(u)}
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <span className="text-xs text-slate-400">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      {detailUser && (
        <div
          ref={detailDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-detail-title"
          tabIndex={-1}
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setDetailUser(null)}
          />
          <Card className="relative z-10 w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="user-detail-title" className="font-display text-lg font-bold text-white">
                  {detailUser.full_name}
                </h2>
                <p className="mt-1 text-sm text-slate-400">{detailUser.email}</p>
              </div>
              <button
                type="button"
                aria-label="Close user details"
                onClick={() => setDetailUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <dt className="text-xs text-slate-400">Role</dt>
                <dd className="mt-1 font-semibold text-white">{detailUser.role}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <dt className="text-xs text-slate-400">Account status</dt>
                <dd className="mt-1 font-semibold text-white">
                  {detailUser.is_active ? 'Active' : 'Inactive'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <dt className="text-xs text-slate-400">Created</dt>
                <dd className="mt-1 text-slate-200">{formatDate(detailUser.created_at)}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <dt className="text-xs text-slate-400">Last updated</dt>
                <dd className="mt-1 text-slate-200">{formatDate(detailUser.updated_at)}</dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
              <label
                htmlFor="user-role-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Change role
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <select
                  id="user-role-select"
                  value={roleDraft}
                  disabled={currentAdmin?.id === detailUser.id}
                  onChange={(e) => setRoleDraft(e.target.value)}
                  className="flex-1 rounded-lg border border-white/[0.1] bg-[#0B0F1C] px-3 py-2 text-sm text-slate-200 focus:border-violet-500 focus:outline-none disabled:opacity-60"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={
                    currentAdmin?.id === detailUser.id || roleDraft === detailUser.role
                  }
                  onClick={() => setRoleTarget({ user: detailUser, role: roleDraft })}
                >
                  Update role
                </Button>
              </div>
              {currentAdmin?.id === detailUser.id && (
                <p className="mt-2 text-xs text-slate-400">
                  Administrators cannot change their own role.
                </p>
              )}
            </div>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.is_active ? 'Deactivate account?' : 'Activate account?'}
        description={
          toggleTarget
            ? toggleTarget.is_active
              ? `${toggleTarget.full_name} will immediately lose access to protected endpoints.`
              : `${toggleTarget.full_name} will regain access to their Gatherly account.`
            : ''
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.is_active ? 'danger' : 'primary'}
        isLoading={isUpdating}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(roleTarget)}
        title="Change user role?"
        description={
          roleTarget
            ? `${roleTarget.user.full_name} will be changed from ${roleTarget.user.role} to ${roleTarget.role}.`
            : ''
        }
        confirmLabel="Confirm role change"
        variant="primary"
        isLoading={isRoleUpdating}
        onConfirm={handleConfirmRole}
        onCancel={() => setRoleTarget(null)}
      />
    </AdminLayout>
  );
}
