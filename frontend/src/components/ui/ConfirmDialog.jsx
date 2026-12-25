import { motion } from 'framer-motion';
import { useDialogFocus } from '../../lib/useDialogFocus.js';
import { dialogSpring } from '../../lib/motion.js';
import Button from './Button.jsx';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useDialogFocus(open, onCancel);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      aria-describedby={description ? 'confirm-dialog-description' : undefined}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        onClick={onCancel}
        aria-hidden="true"
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={dialogSpring}
        className="glass-panel-strong relative z-10 w-full max-w-md rounded-2xl p-6 shadow-2xl shadow-black/60"
      >
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
        {description && (
          <p
            id="confirm-dialog-description"
            className="mt-2 text-sm leading-relaxed text-slate-400"
          >
            {description}
          </p>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} size="sm" onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
