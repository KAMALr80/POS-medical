"use client";

import Link from "next/link";
import { AlertTriangle, CalendarClock, IndianRupee, PackageX, Receipt, ShoppingCart, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/components/AuthProvider";
import { Badge, Button, Card, Empty, PageHeader, Spinner, StatusBadge, Table } from "@/components/ui";
import { daysUntil, dateTime, expiry, money, money0, num } from "@/lib/format";
import type { Batch, Product, Sale } from "@/lib/types";

interface Dash {
  today: { sales: number; bills: number };
  month: { sales: number; bills: number; profit: number };
  receivables: number; products: number; stock_value: number;
  expiring_count: number; expired_count: number; low_stock_count: number;
  trend: { day: string; total: number; bills: number }[];
  payment_split: { method: string; total: string }[];
  top_products: { product_name: string; qty: string; revenue: string }[];
  low_stock: Product[]; expiring: Batch[]; recent_sales: Sale[];
}

function Stat({ label, value, sub, icon: Icon, href, tone = "teal" }: { label: string; value: string; sub?: string; icon: typeof Receipt; href?: string; tone?: "teal" | "amber" | "rose" | "slate" }) {
  const toneCls = { teal: "bg-teal-50 text-teal-700", amber: "bg-amber-50 text-amber-700", rose: "bg-rose-50 text-rose-700", slate: "bg-slate-100 text-slate-700" }[tone];
  const body = (
    <Card className="h-full p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-slate-500">{label}</div>
          <div className="tabular mt-1 text-2xl font-semibold text-slate-900">{value}</div>
          {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
        </div>
        <div className={`rounded-lg p-2 ${toneCls}`}><Icon className="h-5 w-5" /></div>
      </div>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default function Dashboard() {
  const { data: d, loading } = useApi<Dash>("/dashboard");
  const { can } = useAuth();
  if (loading || !d) return <Spinner />;

  const trend = d.trend.map((t) => ({ ...t, label: new Date(t.day).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }));
  const payTotal = d.payment_split.reduce((s, p) => s + num(p.total), 0) || 1;
  const topMax = Math.max(1, ...d.top_products.map((p) => num(p.revenue)));

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={<Link href="/pos"><Button size="lg"><ShoppingCart className="h-5 w-5" />New bill</Button></Link>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Today's sales" value={money0(d.today.sales)} sub={`${d.today.bills} bills`} icon={IndianRupee} href="/sales" />
        <Stat label="This month" value={money0(d.month.sales)} sub={`${d.month.bills} bills · est. margin ${money0(d.month.profit)}`} icon={TrendingUp} />
        <Stat label="Expiring soon" value={String(d.expiring_count)} sub={`${d.expired_count} expired batch(es) in stock`} icon={CalendarClock} tone={d.expired_count ? "rose" : "amber"} href={can("admin", "pharmacist") ? "/expiry" : undefined} />
        <Stat label="Low stock items" value={String(d.low_stock_count)} sub={`${d.products} active products`} icon={PackageX} tone="amber" href={can("admin", "pharmacist") ? "/inventory?stock=low" : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Sales — last 14 days">
          <div className="h-64 px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} interval={1} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `₹${v >= 1000 ? (v / 1000).toFixed(0) + "k" : v}`} />
                <Tooltip cursor={{ fill: "#f1f5f9" }} formatter={(v) => [money(Number(v)), "Sales"]}
                  labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload?.bills ?? 0} bills`} contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0", fontSize: 12 }} />
                <Bar dataKey="total" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Payments this month">
          <div className="space-y-3 p-4">
            {d.payment_split.length === 0 && <Empty>No payments yet</Empty>}
            {d.payment_split.map((p) => (
              <div key={p.method}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-medium uppercase text-slate-700">{p.method}</span><span className="tabular text-slate-600">{money0(p.total)} · {Math.round((num(p.total) / payTotal) * 100)}%</span></div>
                <div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-teal-600" style={{ width: `${(num(p.total) / payTotal) * 100}%` }} /></div>
              </div>
            ))}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
              <div><div className="text-xs text-slate-500">Customer dues</div><div className="tabular font-semibold">{money0(d.receivables)}</div></div>
              <div><div className="text-xs text-slate-500">Stock value (cost)</div><div className="tabular font-semibold">{money0(d.stock_value)}</div></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={<span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />Expiring soon</span>}>
          {d.expiring.length === 0 ? <Empty>Nothing expiring</Empty> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {d.expiring.map((b) => {
                const days = daysUntil(b.expiry_date);
                return (
                  <li key={b.id} className="flex items-center justify-between px-4 py-2">
                    <div className="min-w-0"><div className="truncate font-medium text-slate-800">{b.product?.name}</div><div className="text-xs text-slate-500">Batch {b.batch_no} · Qty {b.quantity}</div></div>
                    <Badge tone={days <= 30 ? "red" : "amber"}>{expiry(b.expiry_date)} · {days}d</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title={<span className="flex items-center gap-2"><PackageX className="h-4 w-4 text-rose-500" />Low stock — reorder</span>}>
          {d.low_stock.length === 0 ? <Empty>All items above reorder level</Empty> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {d.low_stock.map((p) => (
                <li key={p.id} className="flex items-center justify-between px-4 py-2">
                  <span className="truncate font-medium text-slate-800">{p.name}</span>
                  <Badge tone={num(p.total_stock) === 0 ? "red" : "amber"}>{num(p.total_stock)} / {p.reorder_level}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Top sellers — 30 days">
          <div className="space-y-3 p-4">
            {d.top_products.map((p) => (
              <div key={p.product_name}>
                <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate text-slate-700">{p.product_name}</span><span className="tabular shrink-0 text-slate-600">{money0(p.revenue)}</span></div>
                <div className="h-1.5 rounded bg-slate-100"><div className="h-1.5 rounded bg-teal-600" style={{ width: `${(num(p.revenue) / topMax) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Recent bills" actions={<Link href="/sales" className="text-xs font-medium text-teal-700 hover:underline">View all</Link>}>
        <Table head={["Invoice", "Customer", "Time", "Amount", "Status"]}>
          {d.recent_sales.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td><Link href={`/sales/${s.id}`} className="font-medium text-teal-700 hover:underline">{s.invoice_no}</Link></td>
              <td>{s.customer?.name ?? s.customer_name ?? "Walk-in"}</td>
              <td className="text-slate-500">{dateTime(s.created_at)}</td>
              <td className="tabular font-medium">{money(s.grand_total)}</td>
              <td><StatusBadge status={s.payment_status} /></td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
