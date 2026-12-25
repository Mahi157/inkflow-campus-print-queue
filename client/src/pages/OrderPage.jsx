import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  X,
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  AlertCircle,
  BookOpen,
  Layers,
  Minus,
  Plus,
  Sparkles,
  BookMarked,
} from 'lucide-react';
import { createOrder, fetchLabManuals } from '../utils/api.js';
import { calculatePrice, formatINR } from '../utils/pricing.js';

const MAX_FILES = 10;
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_PREFIXES = ['application/pdf', 'application/x-pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const DEFAULT_SEMESTERS = [
  '1st Sem',
  '2nd Sem',
  '3rd Sem',
  '4th Sem',
  '5th Sem',
  '6th Sem',
  '7th Sem',
  'All Semesters',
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
  return ALLOWED_EXTENSIONS.includes(ext) && (mime === '' || ALLOWED_MIME_PREFIXES.includes(mime));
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

function getStockBadge(manual) {
  if (!manual.isAvailable || manual.stock <= 0) {
    return {
      label: manual.isAvailable ? 'Out of stock' : 'Unavailable',
      className: 'bg-rose-50 text-rose-700 ring-rose-200',
    };
  }
  if (manual.stock <= 5) {
    return {
      label: `Only ${manual.stock} left`,
      className: 'bg-amber-50 text-amber-800 ring-amber-200',
    };
  }
  return {
    label: `${manual.stock} in stock`,
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  };
}

export default function OrderPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const fileItemsRef = useRef([]);

  const [studentName, setStudentName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [fileItems, setFileItems] = useState([]); // { id, file, isImage, pageCount, detectNote, previewUrl, needsManual }
  const [isDragging, setIsDragging] = useState(false);

  const [printType, setPrintType] = useState('BW');
  const [sided, setSided] = useState('Single');
  const [spiralBinding, setSpiralBinding] = useState(false);
  const [copies, setCopies] = useState(1);

  const [manuals, setManuals] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [manualsLoading, setManualsLoading] = useState(true);
  const [manualsError, setManualsError] = useState('');
  const [selectedManualQty, setSelectedManualQty] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    fileItemsRef.current = fileItems;
  }, [fileItems]);

  useEffect(() => {
    return () => {
      for (const item of fileItemsRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const loadManuals = useCallback(async () => {
    setManualsLoading(true);
    setManualsError('');
    try {
      const data = await fetchLabManuals();
      setManuals(data.manuals || []);
      setSemesters(data.semesters || []);
    } catch (err) {
      setManualsError(err.message || 'Could not load lab manuals.');
    } finally {
      setManualsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManuals();
  }, [loadManuals]);

  const semesterTabs = useMemo(() => {
    const merged = [...DEFAULT_SEMESTERS];
    for (const s of semesters) {
      const clean = String(s || '').trim();
      if (clean && !merged.some((item) => item.toLowerCase() === clean.toLowerCase())) {
        merged.push(clean);
      }
    }
    return ['All', ...merged];
  }, [semesters]);

  const selectedCountBySemester = useMemo(() => {
    const counts = { All: 0 };
    for (const m of manuals) {
      const qty = selectedManualQty[m._id] || 0;
      if (qty > 0) {
        const sem = String(m.semester || 'All Semesters').trim();
        counts.All += qty;
        counts[sem] = (counts[sem] || 0) + qty;
      }
    }
    return counts;
  }, [manuals, selectedManualQty]);

  const visibleManuals = useMemo(() => {
    if (semesterFilter === 'All') return manuals;
    return manuals.filter(
      (m) => String(m.semester || 'All Semesters').trim().toLowerCase() === semesterFilter.toLowerCase()
    );
  }, [manuals, semesterFilter]);

  const selectedManualItems = useMemo(() => {
    return manuals
      .filter((m) => (selectedManualQty[m._id] || 0) > 0)
      .map((m) => ({
        manualId: m._id,
        title: m.title,
        subjectCode: m.subjectCode,
        price: m.price,
        quantity: selectedManualQty[m._id],
      }));
  }, [manuals, selectedManualQty]);

  const totalManualCount = useMemo(
    () => selectedManualItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedManualItems]
  );

  const totalPages = useMemo(
    () => fileItems.reduce((sum, item) => sum + (Number(item.pageCount) > 0 ? Math.floor(Number(item.pageCount)) : 0), 0),
    [fileItems]
  );

  const hasFiles = fileItems.length > 0;

  const pricing = useMemo(
    () =>
      calculatePrice({
        pageCount: hasFiles ? totalPages : 0,
        printType,
        sided,
        spiralBinding,
        copies,
        labManuals: selectedManualItems,
      }),
    [hasFiles, totalPages, printType, sided, spiralBinding, copies, selectedManualItems]
  );

  const adjustManualQty = (manual, delta) => {
    setError('');
    setSelectedManualQty((prev) => {
      const current = prev[manual._id] || 0;
      const next = Math.max(0, Math.min(manual.stock, current + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[manual._id];
        return copy;
      }
      return { ...prev, [manual._id]: next };
    });
  };

  const addFiles = async (fileList) => {
    setError('');
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_FILES - fileItems.length;
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${MAX_FILES} files per order.`);
      return;
    }

    const errors = [];
    const accepted = [];

    for (const file of incoming) {
      if (accepted.length >= remainingSlots) {
        errors.push(`Limit reached: only ${MAX_FILES} files allowed per order.`);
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
        pageCount: image ? 1 : 1,
        detectNote: image ? 'Image · counts as 1 page' : 'Estimating pages...',
        previewUrl: image ? URL.createObjectURL(file) : null,
        needsManual: false,
      });
    }

    if (errors.length > 0) {
      setError(errors[0]);
    }

    if (accepted.length === 0) return;

    setFileItems((prev) => [...prev, ...accepted]);

    // Estimate page counts for newly added PDFs asynchronously
    for (const entry of accepted) {
      if (!entry.isImage) {
        const count = await estimatePdfPages(entry.file);
        setFileItems((prev) =>
          prev.map((item) => {
            if (item.id !== entry.id) return item;
            if (count && count > 0) {
              return {
                ...item,
                pageCount: count,
                detectNote: `Est. ${count} pg · exact count verified on upload`,
              };
            }
            return {
              ...item,
              detectNote: 'Enter pages or let server detect on upload',
            };
          })
        );
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const removeFileItem = (id) => {
    setFileItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const updateFilePageCount = (id, rawVal) => {
    const parsed = Number.parseInt(rawVal, 10);
    setFileItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              pageCount: Number.isNaN(parsed) ? '' : Math.max(1, Math.min(2000, parsed)),
              needsManual: false,
            }
          : item
      )
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!hasFiles && selectedManualItems.length === 0) {
      setError('Please upload at least one PDF/image file or select a lab manual.');
      return;
    }
    if (!studentName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!rollNumber.trim()) {
      setError('Please enter your college roll number.');
      return;
    }

    const formData = new FormData();
    formData.append('studentName', studentName.trim());
    formData.append('rollNumber', rollNumber.trim().toUpperCase());

    if (hasFiles) {
      for (const item of fileItems) {
        formData.append('files', item.file);
      }
      formData.append(
        'filePageCounts',
        JSON.stringify(
          fileItems.map((item) =>
            item.isImage ? 1 : Number.parseInt(item.pageCount, 10) || 0
          )
        )
      );
      formData.append('printType', printType);
      formData.append('sided', sided);
      formData.append('spiralBinding', String(spiralBinding));
      formData.append('copies', String(copies));
    }

    if (selectedManualItems.length > 0) {
      formData.append(
        'labManuals',
        JSON.stringify(
          selectedManualItems.map(({ manualId, quantity }) => ({
            manualId,
            quantity,
          }))
        )
      );
    }

    setSubmitting(true);
    try {
      const result = await createOrder(formData);
      setConfirmation(result);
      loadManuals();
    } catch (err) {
      setError(err.message || 'Could not submit order. Please try again.');
      if (err.data?.requiresManualPageCount && err.data?.failedFileIndex !== undefined) {
        const failedIdx = err.data.failedFileIndex;
        setFileItems((prev) =>
          prev.map((item, idx) =>
            idx === failedIdx ? { ...item, needsManual: true } : item
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyToken = async () => {
    if (!confirmation?.order?.tokenNumber) return;
    try {
      await navigator.clipboard.writeText(confirmation.order.tokenNumber);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const resetForNewOrder = () => {
    for (const item of fileItems) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setConfirmation(null);
    setError('');
    setFileItems([]);
    setSelectedManualQty({});
    setPrintType('BW');
    setSided('Single');
    setSpiralBinding(false);
    setCopies(1);
    setCopiedToken(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (confirmation) {
    const { order } = confirmation;
    const orderFiles =
      Array.isArray(order.files) && order.files.length > 0
        ? order.files
        : order.fileName
          ? [{ fileName: order.fileName, fileType: 'application/pdf', pageCount: order.pageCount || order.totalPages || 0 }]
          : [];
    const orderTotalPages = order.totalPages || order.pageCount || 0;
    const hasManuals = Array.isArray(order.labManuals) && order.labManuals.length > 0;

    return (
      <div className="mx-auto max-w-xl">
        <div className="card overflow-hidden">
          <div className="bg-charcoal px-6 py-8 text-center text-white sm:px-8">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-vermilion-200">
              Order Added to Queue
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">
              Show this token at pickup
            </h1>

            <div className="mt-5 inline-flex items-center gap-3 rounded-2xl bg-white/10 px-6 py-4 backdrop-blur-sm ring-1 ring-white/20">
              <span className="font-mono text-4xl font-bold tracking-tight text-white sm:text-5xl">
                {order.tokenNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyToken}
                className="rounded-xl bg-white/15 p-2 text-stone-100 transition hover:bg-white/25"
                title="Copy token number"
              >
                {copiedToken ? <Check className="h-5 w-5 text-emerald-300" /> : <Copy className="h-5 w-5" />}
              </button>
            </div>
            <p className="mt-3 text-xs text-stone-300">
              {orderFiles.length > 0
                ? `${orderFiles.length} file${orderFiles.length === 1 ? '' : 's'} · ${orderTotalPages} total page${orderTotalPages === 1 ? '' : 's'} verified`
                : 'Lab manuals & practical files order ready for packing'}
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <dl className="divide-y divide-sand/70 text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-charcoal-muted">Student</dt>
                <dd className="font-semibold text-charcoal">
                  {order.studentName}{' '}
                  <span className="ml-1 rounded-md bg-paper-warm px-1.5 py-0.5 font-mono text-xs text-charcoal-soft ring-1 ring-sand">
                    {order.rollNumber}
                  </span>
                </dd>
              </div>

              {orderFiles.length > 0 && (
                <>
                  <div className="py-2.5 space-y-1.5">
                    <dt className="text-charcoal-muted">
                      Attached Files ({orderFiles.length} · {orderTotalPages} pg total)
                    </dt>
                    <dd className="space-y-1">
                      {orderFiles.map((f, idx) => (
                        <div
                          key={`${f.fileName}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-paper-warm px-2.5 py-1.5 text-xs ring-1 ring-sand/80"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0 rounded bg-charcoal px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                              {getFileBadgeLabel({ name: f.fileName })}
                            </span>
                            <span className="truncate font-medium text-charcoal">{f.fileName}</span>
                          </div>
                          <span className="shrink-0 font-mono font-semibold text-charcoal-soft">
                            {f.pageCount} pg
                          </span>
                        </div>
                      ))}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-charcoal-muted">Print Specs</dt>
                    <dd className="font-medium text-charcoal">
                      {order.printType === 'BW' ? 'B&W' : 'Color'} · {order.sided}-Sided · {orderTotalPages} pg × {order.copies}
                      {order.spiralBinding ? ' · Spiral' : ''}
                    </dd>
                  </div>
                </>
              )}

              {hasManuals && (
                <div className="py-2.5 space-y-1.5">
                  <dt className="text-charcoal-muted">Lab Manuals &amp; Files</dt>
                  <dd className="space-y-1">
                    {order.labManuals.map((m) => (
                      <div
                        key={m.manualId}
                        className="flex items-center justify-between gap-2 rounded-lg bg-paper-warm px-2.5 py-1.5 text-xs ring-1 ring-sand/80"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded bg-vermilion-100 px-1.5 py-0.5 font-mono font-bold text-vermilion-800">
                            {m.subjectCode}
                          </span>
                          <span className="truncate font-medium text-charcoal">{m.title}</span>
                        </div>
                        <span className="shrink-0 font-mono font-semibold text-charcoal-soft">
                          ×{m.quantity} · {formatINR(m.price * m.quantity)}
                        </span>
                      </div>
                    ))}
                  </dd>
                </div>
              )}

              <div className="flex justify-between py-2.5">
                <dt className="text-charcoal-muted">Status</dt>
                <dd>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    {order.status}
                  </span>
                </dd>
              </div>

              <div className="flex items-center justify-between pt-4">
                <dt className="font-display text-base font-bold text-charcoal">Total Payable</dt>
                <dd className="font-mono text-2xl font-bold text-vermilion-600">
                  {formatINR(order.totalPrice)}
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate(`/track?q=${encodeURIComponent(order.tokenNumber)}`)}
                className="btn-primary flex-1 py-3"
              >
                Track Order Live
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetForNewOrder}
                className="btn-secondary flex-1 py-3"
              >
                Place Another Order
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-vermilion-50 px-3 py-1 text-xs font-semibold text-vermilion-700 ring-1 ring-vermilion-200">
          <Sparkles className="h-3.5 w-3.5" />
          Campus Print Studio
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
          Print PDFs, photos &amp; grab lab manuals
        </h1>
        <p className="mt-2 text-sm text-charcoal-soft sm:text-base">
          Upload multiple PDFs or images (JPG, PNG, WEBP), add department lab manuals, and get your live ₹ INR bill before you walk to the counter.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Student Details */}
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-charcoal">
              1. Student Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="studentName" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal-muted">
                  Full Name
                </label>
                <input
                  id="studentName"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  required
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="rollNumber" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal-muted">
                  Roll Number
                </label>
                <input
                  id="rollNumber"
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. 22CS045"
                  required
                  className="input-field font-mono uppercase"
                />
              </div>
            </div>
          </section>

          {/* Multi-File Upload Zone */}
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-charcoal">
                2. Upload Files (PDF &amp; Images)
              </h2>
              <span className="font-mono text-[11px] font-medium text-charcoal-muted">
                {fileItems.length}/{MAX_FILES} files · Max 25 MB each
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
              className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition ${
                fileItems.length > 0 ? 'py-5' : 'py-9'
              } ${
                isDragging
                  ? 'border-vermilion-600 bg-vermilion-50/70'
                  : 'border-sand-dark bg-paper/80 hover:border-vermilion-500 hover:bg-vermilion-50/35'
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-vermilion-600 shadow-sm ring-1 ring-sand">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-charcoal">
                {fileItems.length > 0 ? (
                  <>
                    Add more files, or <span className="text-vermilion-600">browse device</span>
                  </>
                ) : (
                  <>
                    Drop PDFs or images here, or <span className="text-vermilion-600">browse files</span>
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-charcoal-muted">
                Supports PDF, JPG, PNG, WEBP · Optional if ordering lab manuals only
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

            {fileItems.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-charcoal-soft">
                    Attached queue ({fileItems.length} file{fileItems.length === 1 ? '' : 's'})
                  </span>
                  <span className="rounded-full bg-charcoal px-2.5 py-0.5 font-mono text-[11px] font-bold text-paper">
                    {totalPages} total page{totalPages === 1 ? '' : 's'}
                  </span>
                </div>

                {fileItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                      item.needsManual
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-sand bg-paper-warm/60'
                    }`}
                  >
                    {item.isImage && item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-12 w-12 shrink-0 rounded-lg border border-sand object-cover bg-white"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-sand bg-white text-vermilion-600">
                        {item.isImage ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 rounded bg-charcoal px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                          {getFileBadgeLabel(item.file)}
                        </span>
                        <p className="truncate text-sm font-semibold text-charcoal" title={item.file.name}>
                          {item.file.name}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[11px] text-charcoal-muted">
                        {formatFileSize(item.file.size)} · {item.needsManual ? 'Please enter page count' : item.detectNote}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.isImage ? (
                        <span className="rounded-lg border border-sand bg-white px-2.5 py-1 font-mono text-xs font-bold text-charcoal">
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
                            className="w-16 rounded-lg border border-sand bg-white px-2 py-1 text-center font-mono text-xs font-bold text-charcoal focus:border-vermilion-600 focus:outline-none focus:ring-2 focus:ring-vermilion-600/20"
                          />
                          <span className="text-[11px] font-medium text-charcoal-muted">pg</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removeFileItem(item.id)}
                        className="rounded-lg p-1.5 text-charcoal-muted transition hover:bg-white hover:text-rose-600"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Lab Manuals & Practical Files */}
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-vermilion-600" />
                <h2 className="font-display text-base font-bold text-charcoal">
                  Select Lab Manuals &amp; Practical Files
                </h2>
              </div>
              {totalManualCount > 0 && (
                <span className="rounded-full bg-vermilion-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-vermilion-700 ring-1 ring-vermilion-200">
                  {totalManualCount} selected
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-charcoal-muted">
              Pre-printed department lab manuals &amp; record files ready for counter pickup.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter lab manuals by semester">
              {semesterTabs.map((sem) => {
                const active = semesterFilter === sem;
                const selectedInTab = selectedCountBySemester[sem] || 0;
                return (
                  <button
                    key={sem}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSemesterFilter(sem)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-charcoal text-paper shadow-sm'
                        : 'border border-sand bg-paper-warm/70 text-charcoal-soft hover:border-sand-dark hover:bg-paper-deep hover:text-charcoal'
                    }`}
                  >
                    <span>{sem}</span>
                    {selectedInTab > 0 && sem !== 'All' && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                          active
                            ? 'bg-vermilion-600 text-white'
                            : 'bg-vermilion-100 text-vermilion-800'
                        }`}
                      >
                        {selectedInTab}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {manualsLoading ? (
              <div className="mt-4 flex items-center justify-center rounded-xl border border-sand bg-paper py-8 text-sm text-charcoal-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-vermilion-600" />
                Loading lab manuals...
              </div>
            ) : manualsError ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{manualsError}</span>
              </div>
            ) : visibleManuals.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-sand-dark bg-paper py-8 text-center text-xs text-charcoal-muted">
                No lab manuals available for this semester yet.
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {visibleManuals.map((manual) => {
                  const qty = selectedManualQty[manual._id] || 0;
                  const stockBadge = getStockBadge(manual);
                  const disabled = !manual.isAvailable || manual.stock <= 0;

                  return (
                    <div
                      key={manual._id}
                      className={`flex flex-col justify-between rounded-xl border-2 p-3.5 transition ${
                        qty > 0
                          ? 'border-vermilion-600 bg-vermilion-50/45'
                          : disabled
                            ? 'border-sand/70 bg-paper/80 opacity-65'
                            : 'border-sand bg-white hover:border-sand-dark'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="rounded-md bg-charcoal px-2 py-0.5 font-mono text-[11px] font-bold text-paper">
                            {manual.subjectCode}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${stockBadge.className}`}
                          >
                            {stockBadge.label}
                          </span>
                        </div>
                        <p className="mt-2 font-display text-sm font-bold leading-snug text-charcoal">
                          {manual.title}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-charcoal-muted">
                          {manual.semester}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-sand/70 pt-2.5">
                        <span className="font-mono text-base font-bold text-charcoal">
                          {formatINR(manual.price)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustManualQty(manual, -1)}
                            disabled={qty === 0}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-sand bg-white text-charcoal transition hover:bg-paper-warm disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Decrease quantity for ${manual.title}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono text-sm font-bold text-charcoal">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustManualQty(manual, 1)}
                            disabled={disabled || qty >= manual.stock}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-sand bg-white text-charcoal transition hover:border-vermilion-500 hover:bg-vermilion-50 hover:text-vermilion-700 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Increase quantity for ${manual.title}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Print Options */}
          <section className={`card p-5 sm:p-6 transition ${!hasFiles ? 'opacity-65' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-charcoal">
                3. Print Preferences
              </h2>
              {!hasFiles && (
                <span className="text-xs font-medium text-charcoal-muted">
                  Applies when files are attached
                </span>
              )}
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-charcoal-muted">
                  Color Mode
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPrintType('BW')}
                    className={`rounded-xl border-2 p-3.5 text-left transition ${
                      printType === 'BW'
                        ? 'border-vermilion-600 bg-vermilion-50/55'
                        : 'border-sand bg-white hover:border-sand-dark'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-charcoal">Black &amp; White</span>
                      <span className="font-mono text-xs font-bold text-charcoal-soft">₹2/pg</span>
                    </div>
                    <p className="mt-0.5 text-xs text-charcoal-muted">Notes &amp; assignments</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintType('Color')}
                    className={`rounded-xl border-2 p-3.5 text-left transition ${
                      printType === 'Color'
                        ? 'border-vermilion-600 bg-vermilion-50/55'
                        : 'border-sand bg-white hover:border-sand-dark'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-charcoal">Color</span>
                      <span className="font-mono text-xs font-bold text-vermilion-700">₹10/pg</span>
                    </div>
                    <p className="mt-0.5 text-xs text-charcoal-muted">Charts, photos &amp; diagrams</p>
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-charcoal-muted">
                  Sides
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSided('Single')}
                    className={`rounded-xl border-2 p-3.5 text-left transition ${
                      sided === 'Single'
                        ? 'border-vermilion-600 bg-vermilion-50/55'
                        : 'border-sand bg-white hover:border-sand-dark'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-bold text-charcoal">
                      <FileText className="h-4 w-4 text-charcoal-muted" />
                      Single-Sided
                    </span>
                    <p className="mt-0.5 text-xs text-charcoal-muted">One side per sheet</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSided('Double')}
                    className={`rounded-xl border-2 p-3.5 text-left transition ${
                      sided === 'Double'
                        ? 'border-vermilion-600 bg-vermilion-50/55'
                        : 'border-sand bg-white hover:border-sand-dark'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-2 text-sm font-bold text-charcoal">
                        <Layers className="h-4 w-4 text-emerald-600" />
                        Double-Sided
                      </span>
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                        −20%
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-charcoal-muted">Saves paper &amp; cost</p>
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-center justify-between rounded-xl border-2 p-3.5 transition ${
                    spiralBinding
                      ? 'border-vermilion-600 bg-vermilion-50/55'
                      : 'border-sand bg-white hover:border-sand-dark'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={spiralBinding}
                      onChange={(e) => setSpiralBinding(e.target.checked)}
                      className="h-4 w-4 rounded border-sand-dark text-vermilion-600 focus:ring-vermilion-600"
                    />
                    <div>
                      <span className="flex items-center gap-1.5 text-sm font-bold text-charcoal">
                        <BookOpen className="h-4 w-4 text-charcoal-muted" />
                        Spiral Binding
                      </span>
                      <p className="text-xs text-charcoal-muted">Clear front + back</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-charcoal-soft">+₹30</span>
                </label>

                <div className="flex items-center justify-between rounded-xl border-2 border-sand bg-white p-3.5">
                  <div>
                    <span className="block text-sm font-bold text-charcoal">Copies</span>
                    <span className="text-xs text-charcoal-muted">Sets to print</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-sand text-charcoal hover:bg-paper-warm"
                      aria-label="Decrease copies"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-bold text-charcoal">
                      {copies}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.min(200, c + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-sand text-charcoal hover:bg-paper-warm"
                      aria-label="Increase copies"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Bill Summary */}
        <aside className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="card overflow-hidden">
            <div className="bg-charcoal px-6 py-5 text-white">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-vermilion-200">
                Live Bill Breakdown
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-4xl font-bold tracking-tight">
                  {formatINR(pricing.totalPrice)}
                </span>
                <span className="text-xs text-stone-300">Pay at pickup</span>
              </div>
            </div>

            <div className="space-y-3 p-6 text-sm">
              {hasFiles ? (
                <>
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                      Print Job ({fileItems.length} file{fileItems.length === 1 ? '' : 's'})
                    </p>
                    <span className="font-mono text-[11px] font-semibold text-charcoal-soft">
                      {totalPages} pg total
                    </span>
                  </div>

                  <div className="flex justify-between text-charcoal-soft">
                    <span>Base rate ({printType === 'BW' ? 'B&W' : 'Color'})</span>
                    <span className="font-mono font-medium text-charcoal">
                      {formatINR(pricing.baseRatePerPage)} / pg
                    </span>
                  </div>

                  {sided === 'Double' && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Double-sided discount (20%)</span>
                      <span className="font-mono font-semibold">
                        −{formatINR(pricing.discountPerPage)} / pg
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-charcoal-soft">
                    <span>
                      Printing ({totalPages} pg × {formatINR(pricing.effectiveRatePerPage)})
                    </span>
                    <span className="font-mono font-medium text-charcoal">
                      {formatINR(pricing.printCostPerCopy)}
                    </span>
                  </div>

                  {spiralBinding && (
                    <div className="flex justify-between text-charcoal-soft">
                      <span>Spiral Binding</span>
                      <span className="font-mono font-medium text-charcoal">
                        {formatINR(pricing.bindingCostPerCopy)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between font-semibold text-charcoal">
                    <span>
                      Print Subtotal ({copies} {copies === 1 ? 'copy' : 'copies'})
                    </span>
                    <span className="font-mono">{formatINR(pricing.printSubtotal)}</span>
                  </div>
                </>
              ) : (
                <p className="rounded-xl bg-paper-warm px-3 py-2 text-xs text-charcoal-muted ring-1 ring-sand">
                  No files attached yet — upload PDFs/images or order lab manuals only.
                </p>
              )}

              {selectedManualItems.length > 0 && (
                <div className="border-t border-dashed border-sand-dark pt-3 space-y-2">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                    Lab Manuals &amp; Files ({totalManualCount})
                  </p>
                  {selectedManualItems.map((item) => (
                    <div key={item.manualId} className="flex items-start justify-between gap-2 text-xs text-charcoal-soft">
                      <span className="leading-snug">
                        <span className="font-mono font-semibold text-charcoal">{item.subjectCode}</span>{' '}
                        × {item.quantity}
                      </span>
                      <span className="shrink-0 font-mono font-medium text-charcoal">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold text-charcoal">
                    <span>Manuals Subtotal</span>
                    <span className="font-mono">{formatINR(pricing.manualsSubtotal)}</span>
                  </div>
                </div>
              )}

              <div className="border-t border-sand pt-3 flex items-center justify-between">
                <span className="font-display text-base font-bold text-charcoal">Estimated Total</span>
                <span className="font-mono text-xl font-bold text-vermilion-600">
                  {formatINR(pricing.totalPrice)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || (!hasFiles && selectedManualItems.length === 0)}
                className="btn-primary mt-4 w-full py-3.5 text-base"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Placing Order &amp; Generating Token...
                  </>
                ) : (
                  <>
                    Submit Order
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="pt-1 text-center text-[11px] text-charcoal-muted">
                {hasFiles
                  ? 'Exact PDF pages are verified server-side. Uploaded files auto-delete after pickup.'
                  : 'Stock is reserved immediately upon order submission.'}
              </p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
