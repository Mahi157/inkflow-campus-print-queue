import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { Menu, X, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import BrandMark from './BrandMark.jsx';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { trayItemCount, setDrawerOpen } = useCart();
  const location = useLocation();

  const isPrintActive = location.pathname === '/' || location.pathname === '/print';

  const linkClass = (active) =>
    `px-3 py-1.5 text-sm font-medium transition-colors rounded-lg ${
      active
        ? 'bg-pine-50 text-pine-700 font-semibold'
        : 'text-obsidian-soft hover:text-obsidian hover:bg-canvas-subtle'
    }`;

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-canvas-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Icon-Only Geometric Brand Emblem */}
        <Link to="/" aria-label="Home" className="inline-flex items-center">
          <BrandMark />
        </Link>

        {/* Center: Clean Student Links */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          <Link to="/print" className={linkClass(isPrintActive)}>
            Print Desk
          </Link>
          <NavLink to="/manuals" className={({ isActive }) => linkClass(isActive)}>
            Lab Manuals
          </NavLink>
          <NavLink to="/track" className={({ isActive }) => linkClass(isActive)}>
            Track Order
          </NavLink>
          <NavLink to="/support" className={({ isActive }) => linkClass(isActive)}>
            Support
          </NavLink>
        </nav>

        {/* Right: Single Sleek Cart Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm font-medium text-obsidian shadow-sm transition-colors hover:border-canvas-borderDark hover:bg-canvas-subtle"
          >
            <ShoppingBag className="h-4 w-4 text-obsidian-soft" />
            <span>Cart</span>
            <span
              className={`flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold tabular ${
                trayItemCount > 0
                  ? 'bg-pine-600 text-white'
                  : 'bg-canvas-subtle text-obsidian-muted'
              }`}
              aria-label={`${trayItemCount} items in cart`}
            >
              {trayItemCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-canvas-border bg-white p-1.5 text-obsidian"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-canvas-border bg-white px-4 py-2 md:hidden">
          <nav className="flex flex-col gap-1">
            <Link
              to="/print"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                isPrintActive ? 'bg-pine-50 font-semibold text-pine-700' : 'text-obsidian-soft'
              }`}
            >
              Print Desk
            </Link>
            <NavLink
              to="/manuals"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-pine-50 font-semibold text-pine-700' : 'text-obsidian-soft'
                }`
              }
            >
              Lab Manuals
            </NavLink>
            <NavLink
              to="/track"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-pine-50 font-semibold text-pine-700' : 'text-obsidian-soft'
                }`
              }
            >
              Track Order
            </NavLink>
            <NavLink
              to="/support"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-pine-50 font-semibold text-pine-700' : 'text-obsidian-soft'
                }`
              }
            >
              Support
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}
