import React from 'react';
import { Bell, CheckCircle2, X } from 'lucide-react';

const VARIANT_STYLES = {
  ready: {
    container: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    actionClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
  },
  new_order: {
    container: 'border-amber-300 bg-amber-50 text-amber-950',
    icon: Bell,
    iconClass: 'text-amber-600',
    actionClass: 'bg-pine-600 text-white hover:bg-pine-700',
  },
  info: {
    container: 'border-pine-200 bg-pine-50 text-obsidian',
    icon: Bell,
    iconClass: 'text-pine-600',
    actionClass: 'bg-pine-600 text-white hover:bg-pine-700',
  },
};

export default function ToastBanner({ banner, onClose }) {
  if (!banner) return null;

  const style = VARIANT_STYLES[banner.variant] || VARIANT_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm items-start gap-3 rounded-xl border p-3.5 shadow-elevated transition-all ${style.container}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconClass}`} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold leading-snug">{banner.message}</p>
        {banner.actionLabel && banner.onAction && (
          <button
            type="button"
            onClick={() => {
              banner.onAction();
              onClose();
            }}
            className={`mt-2 inline-flex items-center rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${style.actionClass}`}
          >
            {banner.actionLabel}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-0.5 opacity-70 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
