"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Users,
  Calculator,
  BookOpen,
  Scale,
  FileBarChart2,
  Menu,
  X,
  Truck,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products & Stock", icon: Package },
  { href: "/srs", label: "SR & Challans", icon: Users },
  { href: "/calculator", label: "Bundle Calc & Memo", icon: Calculator },
  { href: "/retailers", label: "Due Ledger", icon: BookOpen },
  { href: "/settlement", label: "Evening Settlement", icon: Scale },
  { href: "/reports", label: "Reports & PDF", icon: FileBarChart2 },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f7fb] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0f2942] text-white shadow-xl z-30">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="h-10 w-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-base tracking-tight leading-tight">DMS Pro</div>
            <div className="text-[11px] text-sky-200/80 font-medium">Distribution ERP v1.0</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-sky-500 text-white shadow-md shadow-sky-900/30"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 m-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-white">Daily Closing Formula</div>
          <div className="text-[11px] leading-relaxed text-sky-200/80">
            Issued = Cash + New Due + Returns
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-40 bg-[#0f2942] text-white px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Truck className="h-4 w-4" />
          </div>
          <div>
            <div className="font-bold text-sm leading-none">DMS Pro</div>
            <div className="text-[10px] text-sky-200/80">Distribution ERP</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs pt-14">
          <div className="bg-[#0f2942] text-white w-72 h-full p-4 space-y-1 shadow-2xl">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? "bg-sky-500 text-white"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</div>
      </main>
    </div>
  );
}
