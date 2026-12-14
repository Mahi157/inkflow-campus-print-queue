import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import {
  CartProvider,
  useCart,
  readActiveTokens,
  writeActiveTokens,
} from './context/CartContext.jsx';
import Navbar from './components/Navbar.jsx';
import CheckoutDrawer from './components/CheckoutDrawer.jsx';
import ToastBanner from './components/ToastBanner.jsx';
import PrintUploadPage from './pages/PrintUploadPage.jsx';
import ManualsPage from './pages/ManualsPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import TrackPage from './pages/TrackPage.jsx';
import SupportPage from './pages/SupportPage.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import { getAuthToken, clearAuthToken, trackOrders } from './utils/api.js';
import { playNotificationChime, sendBrowserNotification } from './utils/notify.js';

function AppShell() {
  const [adminToken, setAdminToken] = useState(() => getAuthToken());
  const { toastMessage, setDrawerOpen, toastBanner, showBanner, dismissBanner } = useCart();
  const navigate = useNavigate();
  const alertedReadyTokensRef = useRef(new Set());

  // Global 6-second student watcher for active tokens in localStorage
  useEffect(() => {
    const checkActiveTokens = async () => {
      const tokens = readActiveTokens();
      if (tokens.length === 0) return;

      const remaining = [];
      let changed = false;

      for (const token of tokens) {
        try {
          const data = await trackOrders(token);
          const match = (data.orders || []).find(
            (o) => String(o.tokenNumber).toUpperCase() === String(token).toUpperCase()
          );

          if (!match) {
            remaining.push(token);
            continue;
          }

          if (match.status === 'PickedUp') {
            changed = true;
            alertedReadyTokensRef.current.delete(token);
            continue;
          }

          remaining.push(token);

          if (match.status === 'Ready' && !alertedReadyTokensRef.current.has(token)) {
            alertedReadyTokensRef.current.add(token);
            playNotificationChime('ready');
            document.title = `Ready! ${token} — InkFlow`;
            sendBrowserNotification(
              `Order ${token} is Ready for Pickup!`,
              'Head to the InkFlow counter to collect your order.'
            );
            showBanner({
              variant: 'ready',
              message: `Order ${token} is Ready for Pickup at the Counter!`,
              actionLabel: 'View Slip',
              onAction: () => navigate(`/track?q=${encodeURIComponent(token)}`),
            });
          }
        } catch {
          remaining.push(token);
        }
      }

      if (changed) {
        writeActiveTokens(remaining);
      }
    };

    const interval = setInterval(checkActiveTokens, 6000);
    return () => clearInterval(interval);
  }, [navigate, showBanner]);

  // Global keyboard shortcuts (ignored when typing inside inputs/textareas/selects)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        navigate('/admin');
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') {
        navigate('/print');
      } else if (e.key === '2') {
        navigate('/manuals');
      } else if (e.key === '3') {
        navigate('/track');
      } else if (e.key === 'c' || e.key === 'C') {
        setDrawerOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, setDrawerOpen]);

  const handleLoginSuccess = (token) => {
    setAdminToken(token);
  };

  const handleLogout = () => {
    clearAuthToken();
    setAdminToken(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-obsidian">
      <Navbar />
      <ToastBanner banner={toastBanner} onClose={dismissBanner} />

      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border border-obsidian bg-obsidian px-4 py-2.5 font-mono text-xs font-semibold text-white shadow-elevated">
          {toastMessage}
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Routes>
          <Route path="/" element={<PrintUploadPage />} />
          <Route path="/print" element={<PrintUploadPage />} />
          <Route path="/manuals" element={<ManualsPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route
            path="/admin"
            element={
              adminToken ? (
                <AdminDashboard onLogout={handleLogout} />
              ) : (
                <AdminLogin onLoginSuccess={handleLoginSuccess} />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="border-t border-canvas-border bg-white/70 py-4 text-xs text-obsidian-muted">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          <span>InkFlow · Campus Print Studio</span>
          <Link
            to="/admin"
            className="font-mono text-[11px] text-obsidian-muted transition-colors hover:text-pine-600"
          >
            Staff Portal
          </Link>
        </div>
      </footer>

      <CheckoutDrawer />
    </div>
  );
}

export default function App() {
  return (
    <CartProvider>
      <AppShell />
    </CartProvider>
  );
}
