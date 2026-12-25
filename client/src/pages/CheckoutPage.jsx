import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Minus, Plus, Loader2, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatINR } from '../utils/pricing.js';
import OrderTicket from '../components/OrderTicket.jsx';

export default function CheckoutPage() {
  const {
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

  if (lastOrder && trayItemCount === 0) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="border-b border-canvas-border pb-3">
          <h1 className="font-display text-xl font-bold text-obsidian">Order Confirmed</h1>
        </div>
        <OrderTicket result={lastOrder} onNewOrder={() => setLastOrder(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border pb-3">
        <h1 className="font-display text-xl font-bold text-obsidian sm:text-2xl">
          Checkout &amp; Order Review
        </h1>
        <div className="flex items-center gap-2">
          <Link to="/print" className="btn-secondary px-3 py-1.5 text-xs">
            + Print Desk
          </Link>
          <Link to="/manuals" className="btn-secondary px-3 py-1.5 text-xs">
            + Lab Manuals
          </Link>
        </div>
      </div>

      {trayItemCount === 0 ? (
        <div className="saas-card p-10 text-center">
          <p className="font-display text-base font-bold text-obsidian">Your Order Cart is empty</p>
          <p className="mt-1 text-xs text-obsidian-muted">
            Upload files for printing or add lab manuals to generate a pickup token.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/print" className="btn-primary">
              Print Desk
            </Link>
            <Link to="/manuals" className="btn-secondary">
              Lab Manuals
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-7">
            {hasActivePrintJob && (
              <div className="saas-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="label-mono">Custom Print Job</span>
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
                    <p className="font-mono text-base font-bold tabular text-obsidian">
                      {formatINR(trayPricing.printSubtotal)}
                    </p>
                    <button
                      type="button"
                      onClick={clearPrintJob}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-canvas-border pt-3">
                  {printFiles.map((f) => (
                    <span
                      key={f.id}
                      className="rounded border border-canvas-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-obsidian-soft"
                    >
                      {f.file.name} ({f.pageCount}pg)
                    </span>
                  ))}
                </div>
              </div>
            )}

            {manualItemsList.length > 0 && (
              <div className="saas-card divide-y divide-canvas-border">
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="label-mono">
                    Lab Manuals ({manualItemsList.reduce((s, m) => s + m.quantity, 0)})
                  </span>
                  <span className="font-mono text-xs font-bold tabular text-obsidian">
                    {formatINR(trayPricing.manualsSubtotal)}
                  </span>
                </div>
                {manualItemsList.map((item) => (
                  <div
                    key={item.manualId}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold tabular text-pine-700">
                        {item.subjectCode}
                      </span>
                      <p className="truncate text-sm font-medium text-obsidian-soft">
                        {item.title}
                      </p>
                      <p className="font-mono text-xs tabular text-obsidian-muted">
                        {formatINR(item.price)} each
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="flex items-center rounded-lg border border-canvas-border bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            adjustManualQuantity({ ...item, _id: item.manualId }, -1)
                          }
                          className="p-1.5 text-obsidian hover:bg-canvas-subtle"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-bold tabular">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            adjustManualQuantity({ ...item, _id: item.manualId }, 1)
                          }
                          disabled={item.quantity >= item.stock}
                          className="p-1.5 text-obsidian hover:bg-canvas-subtle disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeManualFromCart(item.manualId)}
                        className="p-1 text-obsidian-muted hover:text-rose-700"
                        aria-label="Remove manual"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="saas-card space-y-4 p-5 lg:col-span-5">
            <span className="label-mono">Counter Pickup Details</span>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="checkout-name" className="mb-1 block text-xs font-semibold text-obsidian">
                Student Name
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Aarav Sharma"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="checkout-roll" className="mb-1 block text-xs font-semibold text-obsidian">
                Roll Number
              </label>
              <input
                id="checkout-roll"
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                placeholder="22CS045"
                className="field font-mono uppercase tabular"
              />
            </div>

            <div className="space-y-1.5 border-t border-canvas-border pt-3 text-xs">
              {hasActivePrintJob && (
                <div className="flex justify-between text-obsidian-soft">
                  <span>Custom Print Subtotal</span>
                  <span className="font-mono tabular text-obsidian">
                    {formatINR(trayPricing.printSubtotal)}
                  </span>
                </div>
              )}
              {manualItemsList.length > 0 && (
                <div className="flex justify-between text-obsidian-soft">
                  <span>Lab Manuals Subtotal</span>
                  <span className="font-mono tabular text-obsidian">
                    {formatINR(trayPricing.manualsSubtotal)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-canvas-border pt-2 text-sm font-bold text-obsidian">
                <span>Total Payable</span>
                <span className="font-mono text-2xl tabular text-pine-600">
                  {formatINR(trayPricing.totalPrice)}
                </span>
              </div>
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
  );
}
