import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { loginShopkeeper, setAuthToken } from '../utils/api.js';
import { unlockAudio, requestBrowserNotificationPermission } from '../utils/notify.js';

export default function AdminLogin({ onLoginSuccess }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    unlockAudio();
    requestBrowserNotificationPermission();

    if (!pin.trim()) {
      setError('Enter the shopkeeper PIN.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginShopkeeper(pin.trim());
      setAuthToken(data.token);
      onLoginSuccess(data.token);
    } catch (err) {
      setError(err.message || 'Invalid PIN.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm py-8">
      <div className="saas-card overflow-hidden">
        <div className="border-b border-canvas-border bg-obsidian px-5 py-4 text-white">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-pine-300">
            Staff Access
          </p>
          <h1 className="mt-0.5 font-display text-lg font-bold text-white">
            Shopkeeper Counter
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="shopkeeperPin" className="label-mono mb-1.5">
              Shopkeeper PIN
            </label>
            <div className="relative">
              <input
                id="shopkeeperPin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                autoFocus
                className="field pr-10 text-center font-mono text-lg tracking-widest tabular"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-obsidian-muted hover:text-obsidian"
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              'Unlock Counter'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
