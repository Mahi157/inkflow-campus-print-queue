import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Minus,
  Plus,
  AlertCircle,
  Check,
  ArrowRight,
} from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatINR } from '../utils/pricing.js';
import { fetchShopStatus } from '../utils/api.js';
import TiltCard from '../components/TiltCard.jsx';

const MAX_FILES = 10;
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'application/x-pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

function formatFileSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileExtension(name = '') {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function isAllowedFile(file) {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  return (
    ALLOWED_EXTENSIONS.includes(ext) &&
    (mime === '' || ALLOWED_MIME_PREFIXES.includes(mime))
  );
}

function isImageFile(file) {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  return mime.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
}

function getFileBadgeLabel(file) {
  const ext = getFileExtension(file.name).replace('.', '').toUpperCase();
  if (ext === 'JPEG') return 'JPG';
  return ext || 'FILE';
}

async function estimatePdfPages(file) {
  try {
    const buffer = await file.arrayBuffer();
    const decoder = new TextDecoder('latin1');
    const text = decoder.decode(buffer);
    const matches = text.match(/\/Type\s*\/Page(?![sA-Za-z0-9])/g);
    if (matches && matches.length > 0) {
      return matches.length;
    }
    const countMatch = text.match(/\/Count\s+(\d+)/);
    if (countMatch && Number(countMatch[1]) > 0) {
      return Number(countMatch[1]);
    }
  } catch {
    // Silent fallback — backend runs pdf-parse on upload
  }
  return null;
}

export default function PrintUploadPage() {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const [shopStatus, setShopStatus] = useState({ isOpen: true, noticeMessage: '' });

  useEffect(() => {
    let mounted = true;
    fetchShopStatus()
      .then((data) => {
        if (mounted && data) setShopStatus(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const {
    printFiles,
    setPrintFiles,
    printOptions,
    setPrintOptions,
    hasActivePrintJob,
    totalPrintPages,
    draftPrintPricing,
    commitPrintJob,
    removePrintFile,
    setDrawerOpen,
  } = useCart();

  const addFiles = async (fileList) => {
    setError('');
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_FILES - printFiles.length;
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${MAX_FILES} files per print job.`);
      return;
    }

    const errors = [];
    const accepted = [];

    for (const file of incoming) {
      if (accepted.length >= remainingSlots) {
        errors.push(`Limit reached: only ${MAX_FILES} files allowed.`);
        break;
      }
      if (!isAllowedFile(file)) {
        errors.push(`"${file.name}" is not supported. Use PDF, JPG, PNG, or WEBP.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`"${file.name}" exceeds the 25 MB limit.`);
        continue;
      }

      const image = isImageFile(file);
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        isImage: image,
        pageCount: 1,
        detectNote: image ? 'Image · 1 page' : 'Estimating pages...',
        previewUrl: image ? URL.createObjectURL(file) : null,
        needsManual: false,
      });
    }

    if (errors.length > 0) setError(errors[0]);
    if (accepted.length === 0) return;

    setPrintFiles((prev) => [...prev, ...accepted]);

    for (const entry of accepted) {
      if (!entry.isImage) {
        const count = await estimatePdfPages(entry.file);
        setPrintFiles((prev) =>
          prev.map((item) => {
            if (item.id !== entry.id) return item;
            if (count && count > 0) {
              return {
                ...item,
                pageCount: count,
                detectNote: `Est. ${count} pg`,
              };
            }
            return {
              ...item,
              detectNote: 'Enter pages or verify on upload',
            };
          })
        );
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const updateFilePageCount = (id, rawVal) => {
    const parsed = Number.parseInt(rawVal, 10);
    setPrintFiles((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              pageCount: Number.isNaN(parsed)
                ? ''
                : Math.max(1, Math.min(2000, parsed)),
              needsManual: false,
            }
          : item
      )
    );
  };

  const handleAddPrintJob = () => {
    setError('');
    if (printFiles.length === 0) {
      setError('Upload at least one PDF or image file first.');
      return;
    }
    commitPrintJob();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-canvas-border pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-xl font-bold text-obsidian sm:text-2xl">
            Print Desk
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              shopStatus.isOpen
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                shopStatus.isOpen ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {shopStatus.isOpen ? 'Counter Open' : 'Counter Paused'}
          </span>
        </div>
        <Link
          to="/manuals"
          className="font-mono text-xs font-semibold text-pine-600 hover:text-pine-700"
        >
          Browse Lab Manuals →
        </Link>
      </div>

      {!shopStatus.isOpen && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          {shopStatus.noticeMessage
            ? shopStatus.noticeMessage
            : 'The print counter is temporarily paused (lunch break / rush). Orders placed now will be queued.'}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Uploader + Tactile Print Option Toggles */}
        <div className="space-y-5 lg:col-span-7">
          <div className="saas-card p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="label-mono">1. Upload Files (PDF, JPG, PNG, WEBP)</span>
              <span className="font-mono text-[11px] tabular text-obsidian-muted">
                {printFiles.length}/{MAX_FILES} · Max 25 MB
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition-all ${
                printFiles.length > 0 ? 'py-5' : 'py-9'
              } ${
                isDragging
                  ? 'border-pine-600 bg-pine-50/70'
                  : 'border-canvas-borderDark bg-canvas/80 hover:border-pine-500 hover:bg-pine-50/30'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-canvas-border bg-white text-pine-600 shadow-sm">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-obsidian">
                {printFiles.length > 0
                  ? 'Drop more files or click to add'
                  : 'Drop PDFs or images here, or click to browse'}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-obsidian-muted">
                .pdf · .jpg · .jpeg · .png · .webp
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => addFiles(e.target.files)}
                className="hidden"
              />
            </div>

            {printFiles.length > 0 && (
              <div className="mt-4 divide-y divide-canvas-border rounded-lg border border-canvas-border bg-canvas">
                <div className="flex items-center justify-between px-3 py-2 text-xs">
                  <span className="font-mono font-semibold uppercase tracking-wide text-obsidian-muted">
                    {printFiles.length} file{printFiles.length === 1 ? '' : 's'} queued
                  </span>
                  <span className="font-mono font-bold tabular text-obsidian">
                    {totalPrintPages} pg total
                  </span>
                </div>

                {printFiles.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 px-3 py-2.5 ${
                      item.needsManual ? 'bg-amber-50' : 'bg-white'
                    }`}
                  >
                    {item.isImage && item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-10 w-10 shrink-0 rounded-md border border-canvas-border object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-canvas-border bg-canvas-subtle text-pine-600">
                        {item.isImage ? (
                          <ImageIcon className="h-4 w-4" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 rounded bg-obsidian px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {getFileBadgeLabel(item.file)}
                        </span>
                        <p
                          className="truncate text-sm font-medium text-obsidian"
                          title={item.file.name}
                        >
                          {item.file.name}
                        </p>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-obsidian-muted">
                        {formatFileSize(item.file.size)} ·{' '}
                        {item.needsManual ? 'Enter page count' : item.detectNote}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.isImage ? (
                        <span className="rounded-md border border-canvas-border bg-canvas-subtle px-2 py-1 font-mono text-xs font-semibold tabular text-obsidian">
                          1 pg
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            max="2000"
                            value={item.pageCount}
                            onChange={(e) => updateFilePageCount(item.id, e.target.value)}
                            aria-label={`Page count for ${item.file.name}`}
                            className="w-14 rounded-md border border-canvas-border bg-white px-1.5 py-1 text-center font-mono text-xs font-semibold tabular text-obsidian focus:border-pine-600 focus:outline-none"
                          />
                          <span className="font-mono text-[11px] text-obsidian-muted">pg</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removePrintFile(item.id)}
                        className="rounded p-1 text-obsidian-muted hover:bg-canvas-subtle hover:text-rose-700"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="saas-card p-5 space-y-4">
            <span className="label-mono">2. Print Preferences</span>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-obsidian">Color Mode</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintOptions((p) => ({ ...p, printType: 'BW' }))}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      printOptions.printType === 'BW'
                        ? 'border-pine-600 bg-pine-50/80 ring-1 ring-pine-600/20'
                        : 'border-canvas-border bg-white hover:border-canvas-borderDark'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-obsidian">B&amp;W</span>
                      <span className="font-mono text-xs font-semibold tabular text-obsidian-muted">
                        ₹2/pg
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintOptions((p) => ({ ...p, printType: 'Color' }))}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      printOptions.printType === 'Color'
                        ? 'border-pine-600 bg-pine-50/80 ring-1 ring-pine-600/20'
                        : 'border-canvas-border bg-white hover:border-canvas-borderDark'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-obsidian">Color</span>
                      <span className="font-mono text-xs font-semibold tabular text-pine-600">
                        ₹10/pg
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-obsidian">Sides</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintOptions((p) => ({ ...p, sided: 'Single' }))}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      printOptions.sided === 'Single'
                        ? 'border-pine-600 bg-pine-50/80 ring-1 ring-pine-600/20'
                        : 'border-canvas-border bg-white hover:border-canvas-borderDark'
                    }`}
                  >
                    <span className="text-sm font-semibold text-obsidian">Single</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintOptions((p) => ({ ...p, sided: 'Double' }))}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      printOptions.sided === 'Double'
                        ? 'border-pine-600 bg-pine-50/80 ring-1 ring-pine-600/20'
                        : 'border-canvas-border bg-white hover:border-canvas-borderDark'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold text-obsidian">Double</span>
                      <span className="font-mono text-[11px] font-bold text-emerald-600">
                        −20%
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 transition-all ${
                  printOptions.spiralBinding
                    ? 'border-pine-600 bg-pine-50/80 ring-1 ring-pine-600/20'
                    : 'border-canvas-border bg-white hover:border-canvas-borderDark'
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-obsidian">
                  <input
                    type="checkbox"
                    checked={printOptions.spiralBinding}
                    onChange={(e) =>
                      setPrintOptions((p) => ({ ...p, spiralBinding: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-canvas-borderDark text-pine-600 focus:ring-pine-600"
                  />
                  Spiral Binding
                </span>
                <span className="font-mono text-xs font-semibold tabular text-obsidian-muted">
                  +₹30
                </span>
              </label>

              <div className="flex items-center justify-between rounded-lg border border-canvas-border bg-white px-3 py-2">
                <span className="text-xs font-semibold text-obsidian">Copies</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintOptions((p) => ({ ...p, copies: Math.max(1, p.copies - 1) }))
                    }
                    className="rounded border border-canvas-border p-1 text-obsidian hover:bg-canvas-subtle"
                    aria-label="Decrease copies"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono text-sm font-bold tabular text-obsidian">
                    {printOptions.copies}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPrintOptions((p) => ({ ...p, copies: Math.min(200, p.copies + 1) }))
                    }
                    className="rounded border border-canvas-border p-1 text-obsidian hover:bg-canvas-subtle"
                    aria-label="Increase copies"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live 3D Interactive Print Pass & Itemized Receipt */}
        <div className="lg:sticky lg:top-20 lg:col-span-5 space-y-4">
          <TiltCard className="saas-card" maxTilt={3}>
            <div className="bg-obsidian px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-pine-300">
                  Live Print Pass
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  #IF-PREVIEW
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-3xl font-bold tabular text-white">
                  {formatINR(draftPrintPricing.totalPrice)}
                </span>
                <span className="font-mono text-xs tabular text-slate-300">
                  {printFiles.length} file{printFiles.length === 1 ? '' : 's'} ·{' '}
                  {printFiles.length > 0 ? totalPrintPages : 0} pg
                </span>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-canvas-border bg-canvas-subtle/70 p-3 font-mono">
                <div>
                  <span className="block text-[10px] uppercase text-obsidian-muted">Mode</span>
                  <span className="font-semibold text-obsidian">
                    {printOptions.printType === 'BW' ? 'Black & White' : 'Full Color'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-obsidian-muted">Sides</span>
                  <span className="font-semibold text-obsidian">
                    {printOptions.sided}-Sided
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-obsidian-muted">Binding</span>
                  <span className="font-semibold text-obsidian">
                    {printOptions.spiralBinding ? 'Spiral (+₹30)' : 'None'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-obsidian-muted">Copies</span>
                  <span className="font-semibold tabular text-obsidian">
                    {printOptions.copies}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-obsidian-soft">
                  <span>Effective page rate</span>
                  <span className="font-mono tabular text-obsidian">
                    {formatINR(draftPrintPricing.effectiveRatePerPage)}/pg
                  </span>
                </div>
                <div className="flex justify-between text-obsidian-soft">
                  <span>
                    Print subtotal ({printFiles.length > 0 ? totalPrintPages : 0} pg ×{' '}
                    {printOptions.copies})
                  </span>
                  <span className="font-mono tabular text-obsidian">
                    {formatINR(draftPrintPricing.printSubtotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddPrintJob}
                disabled={printFiles.length === 0}
                className="btn-primary w-full py-3"
              >
                {hasActivePrintJob ? (
                  <>
                    <Check className="h-4 w-4" />
                    Update Print Job in Order
                  </>
                ) : (
                  'Add Print Job to Order'
                )}
              </button>

              {hasActivePrintJob && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <span className="font-medium">Print job added to Order Cart.</span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex items-center gap-1 font-mono font-bold underline underline-offset-2"
                  >
                    Checkout
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </TiltCard>
        </div>
      </div>
    </div>
  );
}
