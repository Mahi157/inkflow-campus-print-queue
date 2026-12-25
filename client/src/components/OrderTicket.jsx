import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, ArrowRight, Download } from 'lucide-react';
import { formatINR } from '../utils/pricing.js';
import { downloadTokenSlip } from '../utils/receipt.js';
import TiltCard from './TiltCard.jsx';

function fileExtBadge(name = '') {
  const idx = name.lastIndexOf('.');
  const ext = idx >= 0 ? name.slice(idx + 1).toUpperCase() : 'FILE';
  return ext === 'JPEG' ? 'JPG' : ext;
}

export default function OrderTicket({ result, onNewOrder, onNavigate }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const order = result?.order;
  if (!order) return null;

  const orderFiles =
    Array.isArray(order.files) && order.files.length > 0
      ? order.files
      : order.fileName
        ? [{ fileName: order.fileName, pageCount: order.totalPages || order.pageCount || 0 }]
        : [];
  const totalPages = order.totalPages || order.pageCount || 0;
  const orderManuals = Array.isArray(order.labManuals) ? order.labManuals : [];

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(order.tokenNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failures
    }
  };

  return (
    <TiltCard className="saas-card" maxTilt={3}>
      <div className="bg-obsidian px-5 py-5 text-white">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-pine-300">
              Pickup Token Pass
            </p>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="font-mono text-4xl font-bold tabular tracking-tight text-white">
                {order.tokenNumber}
              </span>
              <button
                type="button"
                onClick={copyToken}
                className="rounded-lg border border-white/20 p-1.5 text-slate-200 transition-colors hover:bg-white/10"
                title="Copy token number"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase text-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            {order.status}
          </span>
        </div>
      </div>

      <div className="divide-y divide-canvas-border px-5 text-sm">
        <div className="flex justify-between gap-4 py-3">
          <span className="text-obsidian-muted">Student</span>
          <span className="text-right font-semibold text-obsidian">
            {order.studentName}
            <span className="ml-2 font-mono text-xs font-semibold tabular text-obsidian-soft">
              {order.rollNumber}
            </span>
          </span>
        </div>

        {orderFiles.length > 0 && (
          <div className="py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="label-mono">
                Print Job ({orderFiles.length} file{orderFiles.length === 1 ? '' : 's'})
              </span>
              <span className="font-mono text-xs tabular text-obsidian-soft">
                {order.printType === 'BW' ? 'B&W' : 'Color'} · {order.sided}-Sided · {totalPages}pg ×{' '}
                {order.copies}
                {order.spiralBinding ? ' · Spiral' : ''}
              </span>
            </div>
            <div className="space-y-1">
              {orderFiles.map((f, idx) => (
                <div
                  key={`${f.fileName}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 font-mono text-[10px] font-bold text-obsidian-muted">
                      {fileExtBadge(f.fileName)}
                    </span>
                    <span className="truncate font-medium text-obsidian">{f.fileName}</span>
                  </div>
                  <span className="shrink-0 font-mono tabular text-obsidian-soft">{f.pageCount} pg</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {orderManuals.length > 0 && (
          <div className="py-3 space-y-2">
            <span className="label-mono">
              Lab Manuals ({orderManuals.reduce((s, m) => s + m.quantity, 0)})
            </span>
            <div className="space-y-1">
              {orderManuals.map((m) => (
                <div
                  key={m.manualId || m.subjectCode}
                  className="flex items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas px-2.5 py-1.5 text-xs"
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
          </div>
        )}

        <div className="flex items-center justify-between py-4">
          <span className="font-display text-sm font-bold text-obsidian">Total Payable at Counter</span>
          <span className="font-mono text-2xl font-bold tabular text-pine-600">
            {formatINR(order.totalPrice)}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-canvas-border bg-canvas-subtle/70 p-4 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            if (onNavigate) onNavigate();
            navigate(`/track?q=${encodeURIComponent(order.tokenNumber)}`);
          }}
          className="btn-primary flex-1"
        >
          Track Token
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => downloadTokenSlip(order)}
          className="btn-secondary flex-1"
        >
          <Download className="h-4 w-4" />
          Download Slip
        </button>
        <button
          type="button"
          onClick={() => {
            if (onNewOrder) onNewOrder();
          }}
          className="btn-secondary flex-1"
        >
          New Order
        </button>
      </div>
    </TiltCard>
  );
}
