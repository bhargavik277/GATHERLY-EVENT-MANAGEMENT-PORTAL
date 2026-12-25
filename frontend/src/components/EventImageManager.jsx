import { useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, Trash2 } from 'lucide-react';
import { eventsApi } from '../lib/apiClient.js';
import EventPhoto from './EventPhoto.jsx';
import { resolveEventImage } from '../lib/eventImages.js';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import ConfirmDialog from './ui/ConfirmDialog.jsx';
import FormField from './ui/FormField.jsx';
import Input from './ui/Input.jsx';

export default function EventImageManager({ eventId, images = [], onChange }) {
  const [imageUrl, setImageUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [displayOrder, setDisplayOrder] = useState(String(images.length));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleAdd = async (event) => {
    event.preventDefault();
    setError('');
    if (!imageUrl.trim() || !/^https?:\/\//i.test(imageUrl.trim())) {
      setError('Please provide a valid http:// or https:// image URL.');
      return;
    }
    if (altText.trim().length < 2) {
      setError('Alternative text must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const created = await eventsApi.addImage(eventId, {
        image_url: imageUrl.trim(),
        alt_text: altText.trim(),
        display_order: Math.max(0, Number(displayOrder) || 0),
      });
      setImageUrl('');
      setAltText('');
      setDisplayOrder(String(images.length + 1));
      onChange?.([...images, created].sort((a, b) => a.display_order - b.display_order));
    } catch (err) {
      setError(err?.message || 'Unable to add image.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    setError('');
    try {
      await eventsApi.deleteImage(eventId, deleteTarget.id);
      onChange?.(images.filter((img) => img.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err?.message || 'Unable to remove image.');
      setDeleteTarget(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
        <ImagePlus className="h-5 w-5 text-violet-400" />
        Event images
      </h2>
      <p className="mt-1 text-xs text-slate-400">
        Add external HTTP/HTTPS image URLs (binary file uploads are not supported by the API).
      </p>

      {error && (
        <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-4 text-xs font-medium text-red-400">
          {error}
        </motion.p>
      )}

      <form onSubmit={handleAdd} className="mt-5 grid gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-5">
          <FormField id="img-url" label="Image URL" required>
            <Input
              id="img-url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://cdn.example.com/cover.jpg"
            />
          </FormField>
        </div>
        <div className="sm:col-span-4">
          <FormField id="img-alt" label="Alt text" required>
            <Input
              id="img-alt"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Main stage keynote"
            />
          </FormField>
        </div>
        <div className="sm:col-span-1">
          <FormField id="img-order" label="Order">
            <Input
              id="img-order"
              type="number"
              min="0"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="md" isLoading={isSaving} className="w-full">
            Add image
          </Button>
        </div>
      </form>

      {images.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img) => (
            <div
              key={img.id}
              className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0F1C]"
            >
              <EventPhoto
                src={img.image_url}
                fallbackSrc={resolveEventImage({ title: img.alt_text }).fallbackSrc}
                alt={img.alt_text}
                loading="lazy"
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">{img.alt_text}</p>
                  <p className="text-[11px] text-slate-400">Order #{img.display_order}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove image ${img.alt_text}`}
                  onClick={() => setDeleteTarget(img)}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove image?"
        description="This removes the image reference from the event listing."
        confirmLabel="Remove"
        variant="danger"
        isLoading={isSaving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
