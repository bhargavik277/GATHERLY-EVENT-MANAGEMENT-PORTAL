import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT } from "../lib/motion.js";
import { eventsApi } from '../lib/apiClient.js';
import AdminLayout from '../components/AdminLayout.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import FormField from '../components/ui/FormField.jsx';
import Input from '../components/ui/Input.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await eventsApi.listCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load categories.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (name.trim().length < 2) {
      setFeedback({ type: 'error', message: 'Category name must be at least 2 characters.' });
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
      };
      if (editingId) {
        await eventsApi.updateCategory(editingId, payload);
        setFeedback({ type: 'success', message: 'Category updated.' });
      } else {
        await eventsApi.createCategory(payload);
        setFeedback({ type: 'success', message: 'Category created.' });
      }
      resetForm();
      await loadCategories();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to save category.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (cat) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || '');
    setFeedback(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      await eventsApi.deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: 'Category deleted.' });
      await loadCategories();
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({ type: 'error', message: err?.message || 'Unable to delete category.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
      >
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Categories</h1>
        <p className="mt-2 text-sm text-slate-400">
          Create, edit, and remove event categories. Categories assigned to events cannot be
          deleted.
        </p>
      </motion.div>

      <Card className="mt-6 p-6">
        <h2 className="font-display text-base font-bold text-white">
          {editingId ? 'Edit category' : 'Add category'}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <FormField id="cat-name" label="Category name" required>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Conference"
              />
            </FormField>
          </div>
          <div className="sm:col-span-5">
            <FormField id="cat-desc" label="Description">
              <Input
                id="cat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional short description"
              />
            </FormField>
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" isLoading={isSaving} className="flex-1">
              <Plus className="h-4 w-4" />
              {editingId ? 'Update' : 'Add'}
            </Button>
            {editingId && (
              <Button variant="ghost" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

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

      <div className="mt-6">
        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 rounded-2xl" />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <ErrorState title="Could not load categories" message={error} onRetry={loadCategories} />
        )}

        {!isLoading && !error && categories.length === 0 && (
          <EmptyState
            title="No categories yet"
            description="Create your first category above to organize events."
          />
        )}

        {!isLoading && !error && categories.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card key={cat.id} className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="font-display text-base font-bold capitalize text-white">
                    {cat.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {cat.description || 'No description'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${cat.name}`}
                    onClick={() => handleEdit(cat)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${cat.name}`}
                    onClick={() => setDeleteTarget(cat)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? This is blocked if any events are currently assigned to it.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        isLoading={isSaving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
