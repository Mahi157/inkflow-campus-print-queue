import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Loader2, AlertCircle, ArrowRight, Search } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatINR } from '../utils/pricing.js';
import TiltCard from '../components/TiltCard.jsx';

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

function getStockLabel(manual) {
  if (!manual.isAvailable || manual.stock <= 0) {
    return {
      text: manual.isAvailable ? 'Out of stock' : 'Unavailable',
      className: 'text-rose-700 bg-rose-50 border-rose-200',
    };
  }
  if (manual.stock <= 5) {
    return {
      text: `Only ${manual.stock} left`,
      className: 'text-amber-800 bg-amber-50 border-amber-200',
    };
  }
  return {
    text: `${manual.stock} in stock`,
    className: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  };
}

export default function ManualsPage() {
  const {
    manuals,
    semesters,
    manualsLoading,
    manualsError,
    manualCart,
    totalManualCount,
    adjustManualQuantity,
    setDrawerOpen,
  } = useCart();

  const [semesterFilter, setSemesterFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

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
    for (const item of Object.values(manualCart)) {
      const sem = String(item.semester || 'All Semesters').trim();
      counts.All += item.quantity;
      counts[sem] = (counts[sem] || 0) + item.quantity;
    }
    return counts;
  }, [manualCart]);

  const visibleManuals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return manuals.filter((m) => {
      const matchesSem =
        semesterFilter === 'All' ||
        String(m.semester || 'All Semesters').trim().toLowerCase() ===
          semesterFilter.toLowerCase();
      if (!matchesSem) return false;
      if (!q) return true;
      return (
        String(m.title || '').toLowerCase().includes(q) ||
        String(m.subjectCode || '').toLowerCase().includes(q)
      );
    });
  }, [manuals, semesterFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border pb-3">
        <div>
          <h1 className="font-display text-xl font-bold text-obsidian sm:text-2xl">
            Lab Manuals &amp; Practical Files
          </h1>
          <p className="mt-0.5 text-xs text-obsidian-muted">
            Pre-printed department manuals &amp; record sheets ready at the counter.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/print" className="btn-secondary py-1.5 px-3 text-xs">
            + Print Desk
          </Link>
          {totalManualCount > 0 && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="btn-primary py-1.5 px-3 text-xs"
            >
              Order Cart ({totalManualCount})
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Search & Semester Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Filter lab manuals by semester"
        >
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
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-pine-600 bg-pine-600 text-white shadow-sm'
                    : 'border-canvas-border bg-white text-obsidian-soft hover:border-canvas-borderDark hover:text-obsidian'
                }`}
              >
                <span>{sem}</span>
                {selectedInTab > 0 && sem !== 'All' && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular leading-none ${
                      active ? 'bg-white/20 text-white' : 'bg-pine-50 text-pine-700'
                    }`}
                  >
                    {selectedInTab}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-obsidian-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subject or code..."
            className="field pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {manualsLoading ? (
        <div className="saas-card flex items-center justify-center py-14 text-sm text-obsidian-muted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-pine-600" />
          Loading lab manuals...
        </div>
      ) : manualsError ? (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{manualsError}</span>
        </div>
      ) : visibleManuals.length === 0 ? (
        <div className="saas-card py-12 text-center text-sm text-obsidian-muted">
          No lab manuals match your filter.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleManuals.map((manual) => {
            const qty = manualCart[manual._id]?.quantity || 0;
            const stock = getStockLabel(manual);
            const disabled = !manual.isAvailable || manual.stock <= 0;

            return (
              <TiltCard
                key={manual._id}
                disabled={disabled}
                maxTilt={3}
                className={`saas-card flex flex-col justify-between p-4 transition-all ${
                  qty > 0 ? 'border-pine-600 ring-1 ring-pine-600/20' : ''
                } ${disabled ? 'opacity-60' : ''}`}
              >
                {/* Book-cover spine accent */}
                <div
                  aria-hidden="true"
                  className={`absolute left-0 top-0 bottom-0 w-1 ${
                    qty > 0 ? 'bg-pine-600' : 'bg-obsidian/15'
                  }`}
                />

                <div className="pl-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-obsidian px-2 py-0.5 font-mono text-[11px] font-bold tabular text-white">
                      {manual.subjectCode}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular ${stock.className}`}
                    >
                      {stock.text}
                    </span>
                  </div>

                  <h2 className="mt-2.5 font-display text-sm font-bold leading-snug text-obsidian">
                    {manual.title}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-obsidian-muted">
                    {manual.semester}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-canvas-border pl-2 pt-3">
                  <span className="font-mono text-base font-bold tabular text-obsidian">
                    {formatINR(manual.price)}
                  </span>

                  {qty === 0 ? (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => adjustManualQuantity(manual, 1)}
                      className="btn-secondary px-3 py-1.5 text-xs hover:border-pine-600 hover:text-pine-600"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="flex items-center rounded-lg border border-pine-600 bg-white">
                      <button
                        type="button"
                        onClick={() => adjustManualQuantity(manual, -1)}
                        className="p-1.5 text-obsidian hover:bg-pine-50"
                        aria-label={`Decrease ${manual.title}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold tabular text-pine-700">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustManualQuantity(manual, 1)}
                        disabled={qty >= manual.stock}
                        className="p-1.5 text-obsidian hover:bg-pine-50 disabled:opacity-40"
                        aria-label={`Increase ${manual.title}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
