import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, Loader2, RefreshCw, AlertCircle, Download, Bell } from 'lucide-react';
import { trackOrders } from '../utils/api.js';
import { formatINR } from '../utils/pricing.js';
import { playNotificationChime } from '../utils/sound.js';
import { downloadTokenSlip } from '../utils/receipt.js';

const STEPS = [
  { key: 'Queued', label: 'Queued' },
  { key: 'Printing', label: 'Printing' },
  { key: 'Ready', label: 'Ready' },
  { key: 'PickedUp', label: 'Picked Up' },
];

const STATUS_BADGE = {
  Queued: 'border-amber-200 bg-amber-50 text-amber-800',
  Printing: 'border-pine-200 bg-pine-50 text-pine-700',
  Ready: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PickedUp: 'border-canvas-border bg-canvas-subtle text-obsidian-muted',
};

function formatStatusLabel(status) {
  return status === 'PickedUp' ? 'Picked Up' : status;
}

function formatTimestamp(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getOrderFiles(order) {
  if (Array.isArray(order.files) && order.files.length > 0) {
    return order.files;
  }
  if (order.fileName && (order.pageCount > 0 || order.totalPages > 0)) {
    return [
      {
        fileName: order.fileName,
        fileType: 'application/pdf',
        pageCount: order.totalPages || order.pageCount,
      },
    ];
  }
  return [];
}

function fileBadge(name = '') {
  const idx = name.lastIndexOf('.');
  const ext = idx >= 0 ? name.slice(idx + 1).toUpperCase() : 'FILE';
  return ext === 'JPEG' ? 'JPG' : ext;
}

function CompactStatusTracker({ status }) {
  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );
  const isReadyOrDone = status === 'Ready' || status === 'PickedUp';

  return (
    <div className="grid grid-cols-4 gap-2">
      {STEPS.map((step, idx) => {
        const done = idx < activeIdx;
        const current = idx === activeIdx;
        const barColor =
          done || current
            ? isReadyOrDone
              ? 'bg-emerald-500'
              : 'bg-pine-600'
            : 'bg-canvas-border';

        return (
          <div key={step.key} className="space-y-1.5">
            <div className={`h-1.5 w-full rounded-full transition-colors ${barColor}`} />
            <p
              className={`font-mono text-[11px] font-semibold ${
                current
                  ? isReadyOrDone
                    ? 'text-emerald-600'
                    : 'text-pine-600'
                  : done
                    ? 'text-obsidian'
                    : 'text-obsidian-muted/60'
              }`}
            >
              {step.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function TrackPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [orders, setOrders] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [readyAlertToken, setReadyAlertToken] = useState('');
  const prevStatusMapRef = useRef(new Map());

  const runSearch = useCallback(async (q, silent = false) => {
    const trimmed = q.trim();
    if (!trimmed) return;

    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await trackOrders(trimmed);
      const nextOrders = data.orders || [];

      if (silent && prevStatusMapRef.current.size > 0) {
        for (const ord of nextOrders) {
          const prevStatus = prevStatusMapRef.current.get(ord._id);
          if (
            (prevStatus === 'Queued' || prevStatus === 'Printing') &&
            ord.status === 'Ready'
          ) {
            playNotificationChime();
            setReadyAlertToken(ord.tokenNumber);
            if (typeof Notification !== 'undefined') {
              const title = `Your InkFlow order ${ord.tokenNumber} is Ready for Pickup!`;
              if (Notification.permission === 'granted') {
                new Notification(title);
              } else if (Notification.permission === 'default') {
                Notification.requestPermission().then((perm) => {
                  if (perm === 'granted') new Notification(title);
                });
              }
            }
          }
        }
      }

      const nextMap = new Map();
      for (const ord of nextOrders) {
        nextMap.set(ord._id, ord.status);
      }
      prevStatusMapRef.current = nextMap;

      setOrders(nextOrders);
      setActiveQuery(trimmed);
      setHasSearched(true);
    } catch (err) {
      setError(err.message || 'Unable to track order right now.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery.trim()) {
      runSearch(initialQuery);
    }
  }, [initialQuery, runSearch]);

  useEffect(() => {
    if (!activeQuery || orders.length === 0) return undefined;
    const hasActive = orders.some((o) => o.status !== 'PickedUp');
    if (!hasActive) return undefined;

    const timer = setInterval(() => {
      runSearch(activeQuery, true);
    }, 15000);
    return () => clearInterval(timer);
  }, [activeQuery, orders, runSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed) {
      setError('Enter a token number (e.g. #IF-101) or roll number.');
      return;
    }
    setSearchParams({ q: trimmed });
    runSearch(trimmed);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="border-b border-canvas-border pb-3">
        <h1 className="font-display text-xl font-bold text-obsidian sm:text-2xl">
          Track Token
        </h1>
        <p className="mt-0.5 text-xs text-obsidian-muted">
          Look up by Token Number (<span className="font-mono font-semibold">#IF-101</span>) or Roll Number.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="saas-card p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="#IF-101 or 22CS045"
              className="field pl-9 font-mono tabular"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary px-5">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Lookup'}
          </button>
        </div>
      </form>

      {readyAlertToken && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-600" />
            <span>
              Your InkFlow order <span className="font-mono font-bold">{readyAlertToken}</span> is Ready for Pickup!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReadyAlertToken('')}
            className="font-mono text-xs text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {hasSearched && orders.length === 0 && !loading && (
        <div className="saas-card p-8 text-center">
          <p className="font-display text-sm font-bold text-obsidian">
            No orders found for <span className="font-mono">{activeQuery}</span>
          </p>
          <Link to="/print" className="btn-secondary mt-4">
            Open Print Desk
          </Link>
        </div>
      )}

      {orders.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-obsidian-muted">
            <span>
              <strong className="font-mono tabular text-obsidian">{orders.length}</strong>{' '}
              {orders.length === 1 ? 'order' : 'orders'} for{' '}
              <span className="font-mono font-semibold text-obsidian">{activeQuery}</span>
            </span>
            <button
              type="button"
              onClick={() => runSearch(activeQuery)}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-pine-600 hover:text-pine-700"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {orders.map((order) => {
            const orderFiles = getOrderFiles(order);
            const totalPages = order.totalPages || order.pageCount || 0;
            const hasManuals = Array.isArray(order.labManuals) && order.labManuals.length > 0;

            return (
              <article key={order._id} className="saas-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border bg-canvas-subtle/70 px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-obsidian px-2.5 py-1 font-mono text-base font-bold tabular text-white">
                      {order.tokenNumber}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-obsidian">{order.studentName}</p>
                      <p className="font-mono text-xs tabular text-obsidian-muted">
                        {order.rollNumber}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {order.status === 'Queued' && order.queuePosition && (
                      <span className="rounded-md border border-canvas-border bg-white px-2 py-0.5 font-mono text-xs font-semibold tabular text-obsidian">
                        Queue #{order.queuePosition}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                        STATUS_BADGE[order.status] || STATUS_BADGE.Queued
                      }`}
                    >
                      {order.status === 'Ready' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      )}
                      {formatStatusLabel(order.status)}
                    </span>
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <CompactStatusTracker status={order.status} />

                  <div className="space-y-2.5 rounded-lg border border-canvas-border bg-canvas p-3.5 text-xs">
                    {orderFiles.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="label-mono">
                            Print Files ({orderFiles.length})
                          </span>
                          <span className="font-mono text-xs tabular text-obsidian-soft">
                            {order.printType === 'BW' ? 'B&W' : 'Color'} · {order.sided}-Sided ·{' '}
                            {totalPages}pg × {order.copies}
                            {order.spiralBinding ? ' · Spiral' : ''}
                          </span>
                        </div>
                        {orderFiles.map((f, idx) => (
                          <div
                            key={`${order._id}-f-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-canvas-border bg-white px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="shrink-0 font-mono text-[10px] font-bold text-obsidian-muted">
                                {fileBadge(f.fileName)}
                              </span>
                              <span className="truncate font-medium text-obsidian">
                                {f.fileName}
                              </span>
                            </div>
                            <span className="shrink-0 font-mono tabular text-obsidian-soft">
                              {f.pageCount} pg
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {hasManuals && (
                      <div
                        className={`space-y-1.5 ${
                          orderFiles.length > 0 ? 'border-t border-canvas-border pt-2.5' : ''
                        }`}
                      >
                        <span className="label-mono">Lab Manuals</span>
                        {order.labManuals.map((m) => (
                          <div
                            key={`${order._id}-${m.manualId || m.subjectCode}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-canvas-border bg-white px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="shrink-0 font-mono text-[11px] font-bold tabular text-pine-700">
                                {m.subjectCode}
                              </span>
                              <span className="truncate text-obsidian-soft">{m.title}</span>
                            </div>
                            <span className="shrink-0 font-mono font-semibold tabular text-obsidian">
                              ×{m.quantity} · {formatINR(m.price * m.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-canvas-border pt-2">
                      <span className="text-obsidian-muted">
                        Placed {formatTimestamp(order.createdAt)}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => downloadTokenSlip(order)}
                          className="inline-flex items-center gap-1 rounded-md border border-canvas-border bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-obsidian hover:border-pine-600 hover:text-pine-600"
                        >
                          <Download className="h-3 w-3" />
                          Download Token Slip
                        </button>
                        <span className="font-mono text-base font-bold tabular text-pine-600">
                          {formatINR(order.totalPrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {order.status === 'Ready' && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                      Ready for pickup at the counter. Show token{' '}
                      <span className="font-mono font-bold tabular">{order.tokenNumber}</span>.
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
