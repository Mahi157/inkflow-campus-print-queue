import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Trash2, Minus, Plus, Loader2, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatINR } from '../utils/pricing.js';
import OrderTicket from './OrderTicket.jsx';

export default function CheckoutDrawer() {
  const {
    drawerOpen,
    setDrawerOpen,
    hasActivePrintJob,
    printFiles,
    printOptions,
    totalPrintPages,
    clearPrintJob,
    manualItemsList,
    adjustManualQuantity,
    removeManualFromCart,
    trayItemCount,
    trayPricing,
    submitOrder,
    lastOrder,
    setLastOrder,
    studentName,
    setStudentName,
    rollNumber,
    setRollNumber,
  } = useCart();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!drawerOpen) return null;

  const closeDrawer = () => {
    setDrawerOpen(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!studentName.trim()) {
      setError('Enter student name.');
      return;
    }
    if (!rollNumber.trim()) {
      setError('Enter roll number.');
      return;
    }

    setSubmitting(true);
    try {
      await submitOrder({ studentName, rollNumber });
      setStudentName('');
      setRollNumber('');
    } catch (err) {
      setError(err.message || 'Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const showTicket = lastOrder && trayItemCount === 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-obsidian/45 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-canvas-border bg-canvas shadow-2xl">
        <div className="flex h-14 items-center justify-between border-b border-canvas-border bg-white px-5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-obsidian">Order Cart</h2>
            <span className="font-mono text-xs tabular text-obsidian-muted">
              ({trayItemCount})
            </span>
          </div>
          <div className="flex items-center gap-3">
            {!showTicket && trayItemCount > 0 && (
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className="font-mono text-[11px] font-semibold uppercase tracking-wide text-pine-600 hover:text-pine-700"
              >
                Full Page
              </Link>
            )}
            <button
              type="button"
              onClick={closeDrawer}
              className="rounded-lg border border-canvas-border p-1 text-obsidian-soft hover:bg-canvas-subtle hover:text-obsidian"
              aria-label="Close Order Cart"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {showTicket ? (
            <OrderTicket
              result={lastOrder}
              onNavigate={closeDrawer}
              onNewOrder={() => {
                setLastOrder(null);
                closeDrawer();
              }}
            />
          ) : trayItemCount === 0 ? (
            <div className="saas-card p-6 text-center">
              <p className="font-display text-sm font-bold text-obsidian">Your Order Cart is empty</p>
              <p className="mt-1 text-xs text-obsidian-muted">
                Add a custom print job or select lab manuals to build a single pickup order.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link to="/print" onClick={closeDrawer} className="btn-primary w-full">
                  Open Print Desk
                </Link>
                <Link to="/manuals" onClick={closeDrawer} className="btn-secondary w-full">
                  Browse Lab Manuals
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {hasActivePrintJob && (
                <div className="saas-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="label-mono">Custom Print Job</p>
                      <p className="mt-1 text-sm font-semibold text-obsidian">
                        {printFiles.length} file{printFiles.length === 1 ? '' : 's'} ·{' '}
                        <span className="font-mono tabular">{totalPrintPages} pg</span>
                      </p>
                      <p className="mt-0.5 text-xs text-obsidian-muted">
                        {printOptions.printType === 'BW' ? 'B&W' : 'Color'} · {printOptions.sided}-Sided ·{' '}
                        {printOptions.copies} {printOptions.copies === 1 ? 'copy' : 'copies'}
                        {printOptions.spiralBinding ? ' · Spiral' : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold tabular text-obsidian">
                        {formatINR(trayPricing.printSubtotal)}
                      </p>
                      <button
                        type="button"
                        onClick={clearPrintJob}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1 border-t border-canvas-border pt-2.5">
                    {printFiles.map((item) => (
                      <span
                        key={item.id}
                        className="max-w-full truncate rounded border border-canvas-border bg-canvas px-2 py-0.5 font-mono text-[10px] text-obsidian-soft"
                      >
                        {item.file.name} ({item.pageCount}pg)
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {manualItemsList.length > 0 && (
                <div className="saas-card divide-y divide-canvas-border">
                  <div className="px-4 py-2.5">
                    <span className="label-mono">
                      Lab Manuals ({manualItemsList.reduce((s, m) => s + m.quantity, 0)})
                    </span>
                  </div>
                  {manualItemsList.map((item) => (
                    <div key={item.manualId} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold tabular text-pine-700">
                          {item.subjectCode}
                        </span>
                        <p className="truncate text-xs font-medium text-obsidian-soft" title={item.title}>
                          {item.title}
                        </p>
                        <p className="font-mono text-[11px] tabular text-obsidian-muted">
                          {formatINR(item.price)} ea
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="flex items-center rounded-lg border border-canvas-border bg-white">
                          <button
                            type="button"
                            onClick={() => adjustManualQuantity({ ...item, _id: item.manualId }, -1)}
                            className="p-1 text-obsidian hover:bg-canvas-subtle"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-mono text-xs font-bold tabular">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustManualQuantity({ ...item, _id: item.manualId }, 1)}
                            disabled={item.quantity >= item.stock}
                            className="p-1 text-obsidian hover:bg-canvas-subtle disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeManualFromCart(item.manualId)}
                          className="p-1 text-obsidian-muted hover:text-rose-700"
                          aria-label="Remove manual"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmit} className="saas-card space-y-3 p-4">
                <p className="label-mono">Counter Pickup Details</p>

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="drawer-name" className="mb-1 block text-xs font-semibold text-obsidian">
                    Student Name
                  </label>
                  <input
                    id="drawer-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="drawer-roll" className="mb-1 block text-xs font-semibold text-obsidian">
                    Roll Number
                  </label>
                  <input
                    id="drawer-roll"
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                    placeholder="22CS045"
                    className="field font-mono uppercase tabular"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-canvas-border pt-3">
                  <span className="text-sm font-bold text-obsidian">Total Payable</span>
                  <span className="font-mono text-xl font-bold tabular text-pine-600">
                    {formatINR(trayPricing.totalPrice)}
                  </span>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Token...
                    </>
                  ) : (
                    'Place Order & Get Token'
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
