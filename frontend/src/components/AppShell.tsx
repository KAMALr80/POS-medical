"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import {
  BarChart3, Boxes, CalendarClock, LayoutDashboard, LogOut, Menu, Package, Receipt, Settings, ShoppingCart,
  Stethoscope, Truck, Users, X, Pill,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { cx, Spinner } from "./ui";
import type { Role } from "@/lib/types";

const nav: { href: string; label: string; icon: typeof Package; roles?: Role[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pos", label: "POS Billing", icon: ShoppingCart },
  { href: "/sales", label: "Sales & Invoices", icon: Receipt },
  { href: "/inventory", label: "Inventory", icon: Boxes, roles: ["admin", "pharmacist"] },
  { href: "/expiry", label: "Expiry Manager", icon: CalendarClock, roles: ["admin", "pharmacist"] },
  { href: "/purchases", label: "Purchases", icon: Package, roles: ["admin", "pharmacist"] },
  { href: "/suppliers", label: "Suppliers", icon: Truck, roles: ["admin", "pharmacist"] },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/reports", label: "Reports & GST", icon: BarChart3, roles: ["admin", "pharmacist"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["admin"] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, logout, settings, can } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);

  if (loading || !user) return <Spinner className="py-40" />;

  const items = nav.filter((n) => !n.roles || can(...n.roles));

  return (
    <div className="flex min-h-screen">
      <aside className={cx(
        "no-print fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-slate-900 text-slate-300 transition-transform lg:static lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex items-center gap-2 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-white"><Pill className="h-5 w-5" /></div>
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">{settings.store_name || "MediPOS"}</div>
            <div className="text-xs text-slate-400">Pharmacy POS</div>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {items.map(({ href, label, icon: Icon }) => {
            const active = path === href || path.startsWith(href + "/");
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={cx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active ? "bg-teal-600 text-white" : "hover:bg-slate-800 hover:text-white",
              )}>
                <Icon className="h-4 w-4" />{label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 p-3">
          <div className="px-2 pb-2">
            <div className="truncate text-sm text-white">{user.name}</div>
            <div className="text-xs capitalize text-slate-400">{user.role}</div>
          </div>
          <button onClick={async () => { await logout(); router.replace("/login"); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-800 hover:text-white">
            <LogOut className="h-4 w-4" />Log out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <span className="font-semibold">{settings.store_name || "MediPOS"}</span>
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
