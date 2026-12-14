import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  LogOut,
  Eye,
  Download,
  Loader2,
  AlertCircle,
  X,
  Plus,
  Save,
  Search,
  Printer,
  Bell,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import {
  fetchAdminOrders,
  updateOrderStatus,
  fetchOrderFileBlob,
  fetchLabManuals,
  createLabManual,
  updateLabManual,
  fetchShopStatus,
  updateShopStatus,
  fetchAdminGrievances,
  resolveGrievance,
} from '../utils/api.js';
import { formatINR } from '../utils/pricing.js';
import { playNotificationChime } from '../utils/notify.js';
import { printJobTicketWindow } from '../utils/receipt.js';
import BrandMark from '../components/BrandMark.jsx';

const FILTER_TABS = [
  { key: 'All', label: 'All' },
  { key: 'Queued', label: 'Queued' },
  { key: 'Printing', label: 'Printing' },
  { key: 'Ready', label: 'Ready' },
  { key: 'PickedUp', label: 'Picked Up' },
];

const SEMESTER_OPTIONS = [
  '1st Sem',
  '2nd Sem',
  '3rd Sem',
  '4th Sem',
  '5th Sem',
  '6th Sem',
  '7th Sem',
  'All Semesters',
];

const STATUS_BADGE = {
  Queued: 'border-canvas-border bg-canvas-subtle text-obsidian-soft',
  Printing: 'border-amber-200 bg-amber-50 text-amber-700',
  Ready: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PickedUp: 'border-canvas-border bg-canvas text-obsidian-muted',
};

const NEXT_ACTION = {
  Queued: {
    nextStatus: 'Printing',
    label: 'Start Printing',
    className: 'bg-pine-600 text-white hover:bg-pine-700',
  },
  Printing: {
    nextStatus: 'Ready',
    label: 'Mark Ready',
    className: 'bg-emerald-600 text-white hover:bg-emerald-700',
  },
  Ready: {
    nextStatus: 'PickedUp',
    label: 'Hand Over',
    className: 'bg-obsidian text-white hover:bg-obsidian-soft',
  },
};

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', {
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

export default function AdminDashboard({ onLogout }) {
  const [section, setSection] = useState('orders'); // 'orders' | 'grievances'
  const [activeTab, setActiveTab] = useState('All');
  const [orders, setOrders] = useState([]);
  const [grievances, setGrievances] = useState([]);
  const [openGrievancesCount, setOpenGrievancesCount] = useState(0);
  const [resolvingId, setResolvingId] = useState(null);
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingCount: 0,
    totalRevenue: 0,
  });
  const [counts, setCounts] = useState({
    All: 0,
    Queued: 0,
    Printing: 0,
    Ready: 0,
    PickedUp: 0,
  });

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [orderSearch, setOrderSearch] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const knownOrderIdsRef = useRef(null);

  const [shopStatus, setShopStatus] = useState({ isOpen: true, noticeMessage: '' });
  const [togglingShop, setTogglingShop] = useState(false);

  const [previewModal, setPreviewModal] = useState(null);
  const [fileBusyKey, setFileBusyKey] = useState(null);

  // Lab Manuals Stock Drawer
  const [manualsDrawerOpen, setManualsDrawerOpen] = useState(false);
  const [manuals, setManuals] = useState([]);
  const [manualSemesterFilter, setManualSemesterFilter] = useState('All');
  const [manualsLoading, setManualsLoading] = useState(false);
  const [savingManualId, setSavingManualId] = useState(null);
  const [draftEdits, setDraftEdits] = useState({});
  const [addingManual, setAddingManual] = useState(false);
  const [newManual, setNewManual] = useState({
    title: '',
    subjectCode: '',
    semester: '3rd Sem',
    price: '120',
    stock: '30',
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  const loadOrders = useCallback(
    async (tab = activeTab) => {
      setError('');
      try {
        const data = await fetchAdminOrders(tab);
        const nextOrders = data.orders || [];
        setOrders(nextOrders);
        setStats(data.stats || { totalOrders: 0, pendingCount: 0, totalRevenue: 0 });
        const nextCounts = data.counts || { All: 0, Queued: 0, Printing: 0, Ready: 0, PickedUp: 0 };
        setCounts(nextCounts);

        const nextQueued = nextCounts.Queued ?? 0;

        if (knownOrderIdsRef.current === null) {
          knownOrderIdsRef.current = new Set(nextOrders.map((o) => o._id));
          document.title =
            nextQueued > 0 ? `(${nextQueued}) InkFlow Counter` : 'InkFlow — Campus Print Studio';
        } else {
          const newOrders = nextOrders.filter((o) => !knownOrderIdsRef.current.has(o._id));

          if (newOrders.length > 0) {
            for (const o of newOrders) {
              knownOrderIdsRef.current.add(o._id);
            }
            const latest = newOrders[newOrders.length - 1];
            const alertItems = newOrders.map((o) => ({
              id: o._id,
              tokenNumber: o.tokenNumber,
              studentName: o.studentName,
              totalPrice: o.totalPrice,
              time: formatTime(o.createdAt),
            }));
            setRecentAlerts((prev) => [...alertItems.reverse(), ...prev].slice(0, 10));
            setUnreadAlerts((prev) => {
              const nextUnread = prev + newOrders.length;
              document.title = `(${nextUnread} New!) InkFlow Counter`;
              return nextUnread;
            });

            if (soundEnabled) {
              playNotificationChime('new_order');
            }

            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`New Order ${latest.tokenNumber}`, {
                body: `From ${latest.studentName} — ${formatINR(latest.totalPrice)}`,
              });
            }
          } else if (unreadAlerts === 0) {
            document.title =
              nextQueued > 0 ? `(${nextQueued}) InkFlow Counter` : 'InkFlow — Campus Print Studio';
          }
        }
      } catch (err) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        setError(err.message || 'Failed to load print queue.');
      } finally {
        setLoading(false);
      }
    },
    [activeTab, soundEnabled, onLogout, unreadAlerts]
  );

  const loadManuals = useCallback(async (silent = false) => {
    if (!silent) setManualsLoading(true);
    try {
      const data = await fetchLabManuals();
      const list = data.manuals || [];
      setManuals(list);
      const nextDrafts = {};
      for (const m of list) {
        nextDrafts[m._id] = { price: String(m.price), stock: String(m.stock) };
      }
      setDraftEdits(nextDrafts);
    } catch (err) {
      setError(err.message || 'Failed to load lab manuals.');
    } finally {
      if (!silent) setManualsLoading(false);
    }
  }, []);

  const loadShopStatus = useCallback(async () => {
    try {
      const data = await fetchShopStatus();
      if (data) setShopStatus(data);
    } catch {
      // ignore
    }
  }, []);

  const loadGrievances = useCallback(async () => {
    try {
      const data = await fetchAdminGrievances();
      setGrievances(data.grievances || []);
      setOpenGrievancesCount(data.openCount || 0);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
      }
    }
  }, [onLogout]);

  useEffect(() => {
    loadOrders(activeTab);
    loadManuals();
    loadShopStatus();
    loadGrievances();
  }, [activeTab, loadOrders, loadManuals, loadShopStatus, loadGrievances]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadOrders(activeTab);
      loadGrievances();
    }, 4000);
    return () => clearInterval(interval);
  }, [activeTab, loadOrders, loadGrievances]);

  useEffect(() => {
    return () => {
      document.title = 'InkFlow — Campus Print Studio';
      if (previewModal?.url) URL.revokeObjectURL(previewModal.url);
    };
  }, [previewModal]);

  const handleSetShopOpen = async (nextOpen) => {
    if (shopStatus.isOpen === nextOpen) return;
    setTogglingShop(true);
    setError('');
    try {
      const updated = await updateShopStatus({
        isOpen: nextOpen,
        noticeMessage: nextOpen
          ? ''
          : 'Counter paused for lunch / rush. Orders placed now will be queued.',
      });
      setShopStatus(updated);
      showToast(updated.isOpen ? 'Counter Open' : 'Counter Paused');
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not update counter status.');
    } finally {
      setTogglingShop(false);
    }
  };

  const handleStatusChange = async (order, nextStatus) => {
    setUpdatingId(order._id);
    setError('');
    try {
      const result = await updateOrderStatus(order._id, nextStatus);
      if (nextStatus === 'PickedUp') {
        const count = result.filesDeletedCount || 0;
        showToast(
          count > 0
            ? `${order.tokenNumber} handed over · ${count} file${count === 1 ? '' : 's'} deleted`
            : `${order.tokenNumber} marked Picked Up`
        );
      } else {
        showToast(`${order.tokenNumber} → ${nextStatus}`);
      }
      await loadOrders(activeTab);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePreviewFile = async (order, fileEntry, fileIndex) => {
    const key = `${order._id}-${fileIndex}`;
    setFileBusyKey(key);
    setError('');
    try {
      const { blob, contentType } = await fetchOrderFileBlob(order._id, fileIndex, false);
      const url = URL.createObjectURL(blob);
      setPreviewModal({
        url,
        fileName: fileEntry.fileName,
        tokenNumber: order.tokenNumber,
        isImage: contentType.startsWith('image/'),
      });
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not open file preview.');
    } finally {
      setFileBusyKey(null);
    }
  };

  const handleDownloadFile = async (order, fileEntry, fileIndex) => {
    const key = `${order._id}-${fileIndex}`;
    setFileBusyKey(key);
    setError('');
    try {
      const { blob } = await fetchOrderFileBlob(order._id, fileIndex, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileEntry.fileName || `${order.tokenNumber}-${fileIndex + 1}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not download file.');
    } finally {
      setFileBusyKey(null);
    }
  };

  const handleAddManual = async (e) => {
    e.preventDefault();
    setError('');
    const title = newManual.title.trim();
    const subjectCode = newManual.subjectCode.trim().toUpperCase();
    const semester = newManual.semester.trim() || '3rd Sem';
    const price = Number(newManual.price);
    const stock = Number.parseInt(newManual.stock, 10);

    if (!title || !subjectCode || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      setError('Enter valid manual details.');
      return;
    }

    setAddingManual(true);
    try {
      const res = await createLabManual({
        title,
        subjectCode,
        semester,
        price,
        stock,
        isAvailable: true,
      });
      showToast(`Added ${res.manual.subjectCode}`);
      setNewManual({ title: '', subjectCode: '', semester, price: '120', stock: '30' });
      await loadManuals(true);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not add manual.');
    } finally {
      setAddingManual(false);
    }
  };

  const handleSaveManual = async (manual) => {
    const draft = draftEdits[manual._id];
    if (!draft) return;
    const price = Number(draft.price);
    const stock = Number.parseInt(draft.stock, 10);
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      setError('Invalid price or stock.');
      return;
    }

    setSavingManualId(manual._id);
    try {
      await updateLabManual(manual._id, { price, stock });
      showToast(`Updated ${manual.subjectCode}`);
      await loadManuals(true);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not update manual.');
    } finally {
      setSavingManualId(null);
    }
  };

  const handleToggleAvailability = async (manual) => {
    setSavingManualId(manual._id);
    try {
      await updateLabManual(manual._id, { isAvailable: !manual.isAvailable });
      await loadManuals(true);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not update availability.');
    } finally {
      setSavingManualId(null);
    }
  };

  const handleResolveGrievance = async (grievanceId) => {
    setResolvingId(grievanceId);
    setError('');
    try {
      await resolveGrievance(grievanceId);
      showToast('Grievance marked as Resolved');
      await loadGrievances();
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not resolve grievance.');
    } finally {
      setResolvingId(null);
    }
  };

  const filteredOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .filter((order) => {
      const q = orderSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(order.tokenNumber || '').toLowerCase().includes(q) ||
        String(order.studentName || '').toLowerCase().includes(q) ||
        String(order.rollNumber || '').toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-5">
      {/* Minimal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <Link to="/" aria-label="Home" className="inline-flex items-center">
          <BrandMark />
        </Link>

        <div className="flex items-center gap-2.5">
          {/* Segmented Counter Toggle */}
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
            role="group"
            aria-label="Counter status"
          >
            <button
              type="button"
              disabled={togglingShop}
              onClick={() => handleSetShopOpen(true)}
              className={`rounded-md px-2.5 py-1 transition-all ${
                shopStatus.isOpen
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-obsidian-muted hover:text-obsidian'
              }`}
            >
              Counter: Open
            </button>
            <button
              type="button"
              disabled={togglingShop}
              onClick={() => handleSetShopOpen(false)}
              className={`rounded-md px-2.5 py-1 transition-all ${
                !shopStatus.isOpen
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-obsidian-muted hover:text-obsidian'
              }`}
            >
              Paused
            </button>
          </div>

          {/* Notification Bell + Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setBellOpen((prev) => !prev);
                setUnreadAlerts(0);
                const q = counts.Queued ?? 0;
                document.title = q > 0 ? `(${q}) InkFlow Counter` : 'InkFlow — Campus Print Studio';
              }}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-obsidian-soft transition-colors hover:bg-slate-50 hover:text-obsidian"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadAlerts > 0 && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-pine-600 ring-2 ring-white" />
              )}
            </button>

            {bellOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-elevated z-30">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-semibold text-obsidian">Sound Alerts</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundEnabled;
                      setSoundEnabled(next);
                      if (next) playNotificationChime('new_order');
                    }}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      soundEnabled
                        ? 'bg-pine-50 text-pine-700'
                        : 'bg-slate-100 text-obsidian-muted'
                    }`}
                  >
                    {soundEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto">
                  {recentAlerts.length === 0 ? (
                    <p className="py-3 text-center text-xs text-obsidian-muted">
                      No new order alerts yet.
                    </p>
                  ) : (
                    recentAlerts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-obsidian">{a.tokenNumber}</span>{' '}
                          <span className="truncate text-obsidian-soft">{a.studentName}</span>
                        </div>
                        <span className="font-mono font-semibold tabular text-pine-600">
                          {formatINR(a.totalPrice)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-obsidian-soft transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-obsidian"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          {toast}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Row 1: 3 Compact Minimalist Metric Strips */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className="label-mono">Today&apos;s Orders</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular text-obsidian">
            {stats.totalOrders}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className="label-mono">In Queue</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular text-pine-600">
            {stats.pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className="label-mono">Revenue</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular text-obsidian">
            {formatINR(stats.totalRevenue)}
          </p>
        </div>
      </div>

      {/* Workspace Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('orders')}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all ${
              section === 'orders'
                ? 'border-pine-600 bg-pine-600 text-white'
                : 'border-canvas-border bg-white text-obsidian-soft hover:text-obsidian'
            }`}
          >
            Print &amp; Manual Orders
          </button>

          <button
            type="button"
            onClick={() => setManualsDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-canvas-border bg-white px-3.5 py-1.5 text-xs font-semibold text-obsidian-soft transition-colors hover:text-obsidian"
          >
            <BookOpen className="h-3.5 w-3.5 text-pine-600" />
            <span>Lab Manuals Stock</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('grievances')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all ${
              section === 'grievances'
                ? 'border-pine-600 bg-pine-600 text-white'
                : 'border-canvas-border bg-white text-obsidian-soft hover:text-obsidian'
            }`}
          >
            <span>Grievances</span>
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular leading-none ${
                section === 'grievances'
                  ? 'bg-white/20 text-white'
                  : openGrievancesCount > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-canvas-subtle text-obsidian-muted'
              }`}
            >
              {openGrievancesCount} Open
            </span>
          </button>
        </div>
      </div>

      {section === 'grievances' ? (
        <div className="space-y-3">
          {grievances.length === 0 ? (
            <div className="rounded-xl border border-canvas-border bg-white py-12 text-center text-sm text-obsidian-muted">
              No student grievances reported yet.
            </div>
          ) : (
            <div className="rounded-xl border border-canvas-border bg-white divide-y divide-canvas-border">
              {grievances.map((g) => (
                <div
                  key={g._id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-obsidian px-2 py-0.5 font-mono text-xs font-bold tabular text-white">
                        {g.ticketId}
                      </span>
                      {g.tokenNumber && (
                        <span className="rounded border border-pine-200 bg-pine-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular text-pine-700">
                          {g.tokenNumber}
                        </span>
                      )}
                      <span className="rounded border border-canvas-border bg-canvas-subtle px-2 py-0.5 text-[11px] font-semibold text-obsidian-soft">
                        {g.category}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          g.status === 'Resolved'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {g.status}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-obsidian">
                      {g.studentName}{' '}
                      <span className="font-mono font-normal text-obsidian-muted">
                        ({g.rollNumber})
                      </span>{' '}
                      <span className="font-mono text-[11px] font-normal text-obsidian-muted">
                        · {formatTime(g.createdAt)}
                      </span>
                    </p>
                    <p className="text-sm text-obsidian-soft">{g.description}</p>
                  </div>

                  <div className="shrink-0">
                    {g.status === 'Open' ? (
                      <button
                        type="button"
                        onClick={() => handleResolveGrievance(g._id)}
                        disabled={resolvingId === g._id}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        {resolvingId === g._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Mark Resolved</span>
                      </button>
                    ) : (
                      <span className="font-mono text-xs text-emerald-700">Resolved</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      <>
      {/* Row 2: Segmented Filter Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-obsidian bg-obsidian text-white'
                    : 'border-slate-200 bg-white text-obsidian-muted hover:text-obsidian'
                }`}
              >
                {tab.label}{' '}
                <span className="ml-1 font-mono tabular">({counts[tab.key] ?? 0})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-obsidian-muted" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search #IF-XXX, name, roll..."
              className="field pl-8 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Row 3: Clean Scannable FIFO Order Table */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white flex items-center justify-center py-14 text-sm text-obsidian-muted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-pine-600" />
          Loading queue...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-obsidian-muted">
          No {activeTab === 'All' ? '' : activeTab.toLowerCase()} orders.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] uppercase tracking-wider text-obsidian-muted">
                <tr>
                  <th className="px-4 py-3">Token</th>
                  <th className="px-3 py-3">Student</th>
                  <th className="px-3 py-3">Order Items</th>
                  <th className="px-3 py-3">Total</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.map((order) => {
                  const action = NEXT_ACTION[order.status];
                  const isUpdating = updatingId === order._id;
                  const orderFiles = getOrderFiles(order);
                  const totalPages = order.totalPages || order.pageCount || 0;
                  const isNewOrder =
                    order.createdAt &&
                    Date.now() - new Date(order.createdAt).getTime() < 2 * 60 * 1000 &&
                    order.status !== 'PickedUp';

                  return (
                    <tr
                      key={order._id}
                      className={`align-middle hover:bg-canvas/60 ${
                        isNewOrder ? 'border-l-4 border-l-pine-600 bg-pine-50/30' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-block rounded-md bg-obsidian px-2 py-0.5 font-mono text-xs font-bold tabular text-white">
                            {order.tokenNumber}
                          </span>
                          {isNewOrder && (
                            <span className="rounded-full bg-pine-600 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white">
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-[10px] text-obsidian-muted">
                          {formatTime(order.createdAt)}
                        </p>
                      </td>

                      <td className="px-3 py-3.5">
                        <p className="font-semibold text-obsidian">{order.studentName}</p>
                        <p className="font-mono text-[11px] tabular text-obsidian-muted">
                          {order.rollNumber}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 max-w-[300px]">
                        {orderFiles.length > 0 && (
                          <div className="space-y-0.5">
                            <p className="font-mono text-[11px] tabular text-obsidian-soft">
                              <span
                                className={
                                  order.printType === 'Color'
                                    ? 'font-bold text-pine-600'
                                    : 'font-semibold text-obsidian'
                                }
                              >
                                {order.printType === 'BW' ? 'B&W' : 'Color'}
                              </span>{' '}
                              · {order.sided} · {totalPages}pg × {order.copies}
                              {order.spiralBinding ? ' · Spiral' : ''}
                            </p>
                            <p className="truncate text-[11px] text-obsidian-muted">
                              {orderFiles.map((f) => `${fileBadge(f.fileName)}: ${f.fileName}`).join(', ')}
                            </p>
                          </div>
                        )}

                        {Array.isArray(order.labManuals) && order.labManuals.length > 0 && (
                          <div className={`${orderFiles.length > 0 ? 'mt-1.5' : ''} flex flex-wrap gap-1`}>
                            {order.labManuals.map((m, idx) => (
                              <span
                                key={`${m.manualId || m.subjectCode}-${idx}`}
                                className="inline-flex items-center rounded border border-pine-200 bg-pine-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular text-pine-700"
                                title={m.title}
                              >
                                {m.subjectCode} ×{m.quantity}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 font-mono text-sm font-bold tabular text-obsidian">
                        {formatINR(order.totalPrice)}
                      </td>

                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            STATUS_BADGE[order.status] || STATUS_BADGE.Queued
                          }`}
                        >
                          {order.status === 'PickedUp' ? 'Picked Up' : order.status}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {orderFiles.length > 0 && !order.fileDeleted && (
                            <button
                              type="button"
                              onClick={() => handlePreviewFile(order, orderFiles[0], 0)}
                              disabled={fileBusyKey === `${order._id}-0`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-obsidian-soft hover:border-slate-300 hover:text-obsidian"
                              title="View Files"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">
                                {orderFiles.length > 1 ? `Files (${orderFiles.length})` : 'View'}
                              </span>
                            </button>
                          )}

                          {orderFiles.length > 0 && !order.fileDeleted && (
                            <button
                              type="button"
                              onClick={() => handleDownloadFile(order, orderFiles[0], 0)}
                              disabled={fileBusyKey === `${order._id}-0`}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-obsidian-soft hover:border-slate-300 hover:text-obsidian"
                              title="Download File"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => printJobTicketWindow(order)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-obsidian-soft hover:border-slate-300 hover:text-obsidian"
                            title="Print Slip"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>

                          {action ? (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, action.nextStatus)}
                              disabled={isUpdating}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-sm transition-all disabled:opacity-50 ${action.className}`}
                            >
                              {isUpdating && <Loader2 className="h-3 w-3 animate-spin" />}
                              {action.label}
                            </button>
                          ) : (
                            <span className="px-2 font-mono text-[11px] text-obsidian-muted">
                              Done
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </>
      )}

      {/* Manage Lab Manuals Slide-Over Drawer */}
      {manualsDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-obsidian/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-canvas shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-5">
              <h2 className="font-display text-base font-bold text-obsidian">
                Lab Manuals Stock ({manuals.length})
              </h2>
              <button
                type="button"
                onClick={() => setManualsDrawerOpen(false)}
                className="rounded-lg border border-slate-200 p-1 text-obsidian-soft hover:bg-slate-50"
                aria-label="Close manuals drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <form onSubmit={handleAddManual} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="label-mono">Add Lab Manual</p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newManual.title}
                    onChange={(e) => setNewManual((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Manual Title"
                    required
                    className="field sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={newManual.subjectCode}
                    onChange={(e) =>
                      setNewManual((p) => ({ ...p, subjectCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="BCS-451"
                    required
                    className="field font-mono uppercase tabular"
                  />
                  <select
                    value={newManual.semester}
                    onChange={(e) => setNewManual((p) => ({ ...p, semester: e.target.value }))}
                    className="field"
                  >
                    {SEMESTER_OPTIONS.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={newManual.price}
                    onChange={(e) => setNewManual((p) => ({ ...p, price: e.target.value }))}
                    placeholder="Price ₹"
                    required
                    className="field font-mono tabular"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newManual.stock}
                    onChange={(e) => setNewManual((p) => ({ ...p, stock: e.target.value }))}
                    placeholder="Stock"
                    required
                    className="field font-mono tabular"
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <button type="submit" disabled={addingManual} className="btn-primary px-3.5 py-1.5 text-xs">
                    {addingManual ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>Add Manual</span>
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {['All', ...SEMESTER_OPTIONS].map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setManualSemesterFilter(sem)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      manualSemesterFilter === sem
                        ? 'border-pine-600 bg-pine-600 text-white'
                        : 'border-slate-200 bg-white text-obsidian-soft'
                    }`}
                  >
                    {sem}
                  </button>
                ))}
              </div>

              {manualsLoading ? (
                <div className="py-10 text-center text-xs text-obsidian-muted">Loading...</div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                  {manuals
                    .filter(
                      (m) =>
                        manualSemesterFilter === 'All' ||
                        String(m.semester || 'All Semesters').toLowerCase() ===
                          manualSemesterFilter.toLowerCase()
                    )
                    .map((manual) => {
                      const draft = draftEdits[manual._id] || {
                        price: String(manual.price),
                        stock: String(manual.stock),
                      };
                      const isSaving = savingManualId === manual._id;
                      const isDirty =
                        draft.price !== String(manual.price) ||
                        draft.stock !== String(manual.stock);

                      return (
                        <div key={manual._id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-obsidian px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                {manual.subjectCode}
                              </span>
                              <span className="font-mono text-[11px] text-obsidian-muted">
                                {manual.semester}
                              </span>
                            </div>
                            <p className="mt-1 truncate font-semibold text-obsidian">{manual.title}</p>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              value={draft.price}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [manual._id]: { ...draft, price: e.target.value },
                                }))
                              }
                              className="w-16 rounded border border-slate-200 px-2 py-1 font-mono text-xs tabular"
                              aria-label="Price"
                            />
                            <input
                              type="number"
                              min="0"
                              value={draft.stock}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [manual._id]: { ...draft, stock: e.target.value },
                                }))
                              }
                              className="w-14 rounded border border-slate-200 px-2 py-1 text-center font-mono text-xs tabular"
                              aria-label="Stock"
                            />
                            <button
                              type="button"
                              onClick={() => handleToggleAvailability(manual)}
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                manual.isAvailable
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-rose-200 bg-rose-50 text-rose-700'
                              }`}
                            >
                              {manual.isAvailable ? 'Active' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveManual(manual)}
                              disabled={isSaving || !isDirty}
                              className="inline-flex items-center gap-1 rounded bg-pine-600 px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-35"
                            >
                              <Save className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-obsidian px-2 py-0.5 font-mono text-xs font-bold tabular text-white">
                  {previewModal.tokenNumber}
                </span>
                <p className="truncate text-sm font-semibold text-obsidian">
                  {previewModal.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewModal.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary px-2.5 py-1 text-xs"
                >
                  Open Tab
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewModal.url);
                    setPreviewModal(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white p-1 text-obsidian-muted hover:text-obsidian"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {previewModal.isImage ? (
              <div className="flex flex-1 items-center justify-center overflow-auto bg-canvas p-6">
                <img
                  src={previewModal.url}
                  alt={previewModal.fileName}
                  className="max-h-full max-w-full rounded-lg border border-slate-200 bg-white object-contain shadow-sm"
                />
              </div>
            ) : (
              <iframe
                src={previewModal.url}
                title={`PDF Preview ${previewModal.fileName}`}
                className="flex-1 w-full bg-canvas"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
