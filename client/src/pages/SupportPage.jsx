import React, { useState } from 'react';
import { Mail, Clock, HelpCircle, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { submitGrievance } from '../utils/api.js';
import { useCart } from '../context/CartContext.jsx';

const CATEGORIES = [
  'Print Quality / Smudge',
  'Wrong Page Count / Billing',
  'Lab Manual Defect',
  'Delayed Order',
  'Other',
];

export default function SupportPage() {
  const { studentName: savedName, rollNumber: savedRoll } = useCart();

  const [tokenNumber, setTokenNumber] = useState('');
  const [studentName, setStudentName] = useState(savedName || '');
  const [rollNumber, setRollNumber] = useState(savedRoll || '');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTicket, setCreatedTicket] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!studentName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!rollNumber.trim()) {
      setError('Please enter your roll number.');
      return;
    }
    if (!description.trim()) {
      setError('Please describe the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await submitGrievance({
        tokenNumber: tokenNumber.trim(),
        studentName: studentName.trim(),
        rollNumber: rollNumber.trim().toUpperCase(),
        category,
        description: description.trim(),
      });
      setCreatedTicket(data.grievance);
      setTokenNumber('');
      setDescription('');
    } catch (err) {
      setError(err.message || 'Could not submit grievance.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-canvas-border pb-3">
        <h1 className="font-display text-xl font-bold text-obsidian sm:text-2xl">
          Support &amp; Grievances
        </h1>
        <p className="mt-0.5 text-xs text-obsidian-muted">
          Report print quality issues, billing discrepancies, or defective lab manuals.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Helpdesk Card & Quick FAQ */}
        <div className="space-y-4 lg:col-span-5">
          <div className="saas-card p-5 space-y-4">
            <span className="label-mono">Campus Helpdesk</span>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" />
                <div>
                  <p className="text-xs font-semibold text-obsidian-muted">Email</p>
                  <a
                    href="mailto:support@inkflow-campus.in"
                    className="font-mono text-xs font-semibold text-pine-600 hover:underline"
                  >
                    support@inkflow-campus.in
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" />
                <div>
                  <p className="text-xs font-semibold text-obsidian-muted">Counter Hours</p>
                  <p className="font-mono text-xs font-medium text-obsidian">
                    Mon–Sat, 9:00 AM – 6:00 PM
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="saas-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-pine-600" />
              <span className="label-mono">Quick FAQ</span>
            </div>

            <div className="space-y-3 text-xs text-obsidian-soft">
              <div>
                <p className="font-semibold text-obsidian">Wrong page count or overcharged?</p>
                <p className="mt-0.5">
                  Share your <span className="font-mono">#IF-XXX</span> token below. The counter adjusts billing before handover.
                </p>
              </div>
              <div>
                <p className="font-semibold text-obsidian">Damaged spiral binding or smudged print?</p>
                <p className="mt-0.5">
                  Raise a Print Quality grievance with your token number for a free reprint at the desk.
                </p>
              </div>
              <div>
                <p className="font-semibold text-obsidian">Missing file after pickup?</p>
                <p className="mt-0.5">
                  For student privacy, uploaded PDFs and images are automatically deleted once marked Picked Up.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Raise a Grievance Form */}
        <div className="lg:col-span-7">
          {createdTicket ? (
            <div className="saas-card p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="font-display text-base font-bold text-obsidian">
                    Grievance Logged
                  </h2>
                  <p className="mt-1 text-xs text-obsidian-soft">
                    Your issue has been sent to the shopkeeper counter. Reference your ticket ID below:
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900">Grievance Ticket ID</span>
                <span className="font-mono text-lg font-bold tabular text-emerald-700">
                  {createdTicket.ticketId}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCreatedTicket(null)}
                className="btn-secondary"
              >
                Submit Another Issue
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="saas-card p-5 sm:p-6 space-y-4">
              <span className="label-mono">Raise a Grievance / Issue</span>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="grv-name" className="mb-1 block text-xs font-semibold text-obsidian">
                    Student Name
                  </label>
                  <input
                    id="grv-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="grv-roll" className="mb-1 block text-xs font-semibold text-obsidian">
                    Roll Number
                  </label>
                  <input
                    id="grv-roll"
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                    placeholder="22CS045"
                    className="field font-mono uppercase tabular"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="grv-token" className="mb-1 block text-xs font-semibold text-obsidian">
                    Token Number <span className="font-normal text-obsidian-muted">(Optional)</span>
                  </label>
                  <input
                    id="grv-token"
                    type="text"
                    value={tokenNumber}
                    onChange={(e) => setTokenNumber(e.target.value.toUpperCase())}
                    placeholder="#IF-101"
                    className="field font-mono uppercase tabular"
                  />
                </div>

                <div>
                  <label htmlFor="grv-category" className="mb-1 block text-xs font-semibold text-obsidian">
                    Issue Category
                  </label>
                  <select
                    id="grv-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="field"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="grv-desc" className="mb-1 block text-xs font-semibold text-obsidian">
                  Description
                </label>
                <textarea
                  id="grv-desc"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue clearly so the counter can resolve it quickly..."
                  className="field"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={submitting} className="btn-primary px-5 py-2.5">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Grievance'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
