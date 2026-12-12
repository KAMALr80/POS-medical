"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import { Button, Card, Field, Input, PageHeader, Spinner, Table, cx } from "@/components/ui";
import { date, money, num, today } from "@/lib/format";

interface SalesReport {
  summary: { bills: number; total: string; discount: string; taxable: string; tax: string; due: string };
  returns: number;
  daily: { day: string; bills: number; total: string; tax: string }[];
  by_payment: { method: string; total: string; count: number }[];
  by_user: { name: string; bills: number; total: string }[];
  top_products: { product_name: string; qty: string; revenue: string; profit: string }[];
}
interface GstReport {
  by_rate: { gst_rate: number; taxable: string; cgst: string; sgst: string; tax: string; total: string }[];
  by_hsn: { hsn_code: string; gst_rate: number; qty: string; taxable: string; tax: string }[];
}

function csv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const head = Object.keys(rows[0]);
  const body = [head.join(","), ...rows.map((r) => head.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
  a.download = name; a.click();
}

export default function ReportsPage() {
  const first = today().slice(0, 8) + "01";
  const [from, setFrom] = useState(first);
  const [to, setTo] = useState(today());
  const [tab, setTab] = useState<"sales" | "gst">("sales");
  const { data: s, loading } = useApi<SalesReport>("/reports/sales", { from, to });
  const { data: g } = useApi<GstReport>(tab === "gst" ? "/reports/gst" : null, { from, to });

  return (
    <div className="space-y-4">
      <PageHeader title="Reports & GST" subtitle="Sales summary, payment-wise collection, top products, GSTR-1 style tax summary" />
      <Card className="flex flex-wrap items-end gap-3 p-3">
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <div className="ml-auto flex gap-1 rounded-lg bg-slate-100 p-1">
          {(["sales", "gst"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={cx("rounded-md px-4 py-1.5 text-sm", tab === t ? "bg-white font-medium text-teal-700 shadow" : "text-slate-600")}>{t === "sales" ? "Sales" : "GST"}</button>)}
        </div>
      </Card>

      {loading || !s ? <Spinner /> : tab === "sales" ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            {[["Bills", s.summary.bills], ["Net sales", money(s.summary.total)], ["Taxable", money(s.summary.taxable)], ["GST collected", money(s.summary.tax)], ["Discount given", money(s.summary.discount)], ["Returns", money(s.returns)]].map(([k, v]) => (
              <Card key={String(k)} className="p-3"><div className="text-xs text-slate-500">{k}</div><div className="tabular text-lg font-semibold">{v}</div></Card>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Day-wise sales" actions={<Button size="sm" variant="ghost" onClick={() => csv(`sales_${from}_${to}.csv`, s.daily)}><Download className="h-3.5 w-3.5" />CSV</Button>}>
              <div className="max-h-96 overflow-y-auto">
                <Table head={["Date", "Bills", "GST", "Total"]}>
                  {s.daily.map((d) => <tr key={d.day}><td>{date(d.day)}</td><td>{d.bills}</td><td className="tabular">{money(d.tax)}</td><td className="tabular font-medium">{money(d.total)}</td></tr>)}
                </Table>
              </div>
            </Card>
            <div className="space-y-4">
              <Card title="Collection by payment mode">
                <Table head={["Mode", "Transactions", "Amount"]}>
                  {s.by_payment.map((p) => <tr key={p.method}><td className="uppercase">{p.method}</td><td>{p.count}</td><td className="tabular font-medium">{money(p.total)}</td></tr>)}
                  {num(s.summary.due) > 0 && <tr><td>CREDIT (due)</td><td>—</td><td className="tabular font-medium text-amber-700">{money(s.summary.due)}</td></tr>}
                </Table>
              </Card>
              <Card title="By cashier">
                <Table head={["User", "Bills", "Amount"]}>{s.by_user.map((u) => <tr key={u.name}><td>{u.name}</td><td>{u.bills}</td><td className="tabular">{money(u.total)}</td></tr>)}</Table>
              </Card>
            </div>
          </div>
          <Card title="Top products" actions={<Button size="sm" variant="ghost" onClick={() => csv(`top_products_${from}_${to}.csv`, s.top_products)}><Download className="h-3.5 w-3.5" />CSV</Button>}>
            <Table head={["Product", "Qty sold", "Revenue", "Est. margin"]}>
              {s.top_products.map((p) => <tr key={p.product_name}><td className="font-medium">{p.product_name}</td><td>{num(p.qty)}</td><td className="tabular">{money(p.revenue)}</td><td className="tabular text-emerald-700">{money(p.profit)}</td></tr>)}
            </Table>
          </Card>
        </>
      ) : !g ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Rate-wise summary (B2C outward supplies)" actions={<Button size="sm" variant="ghost" onClick={() => csv(`gst_rate_${from}_${to}.csv`, g.by_rate)}><Download className="h-3.5 w-3.5" />CSV</Button>}>
            <Table head={["GST %", "Taxable", "CGST", "SGST", "Total tax", "Invoice value"]}>
              {g.by_rate.map((r) => <tr key={r.gst_rate}><td>{num(r.gst_rate)}%</td><td className="tabular">{money(r.taxable)}</td><td className="tabular">{money(r.cgst)}</td><td className="tabular">{money(r.sgst)}</td><td className="tabular font-medium">{money(r.tax)}</td><td className="tabular">{money(r.total)}</td></tr>)}
            </Table>
          </Card>
          <Card title="HSN-wise summary" actions={<Button size="sm" variant="ghost" onClick={() => csv(`gst_hsn_${from}_${to}.csv`, g.by_hsn)}><Download className="h-3.5 w-3.5" />CSV</Button>}>
            <Table head={["HSN", "GST %", "Qty", "Taxable", "Tax"]}>
              {g.by_hsn.map((r, i) => <tr key={i}><td className="font-mono">{r.hsn_code}</td><td>{num(r.gst_rate)}%</td><td>{num(r.qty)}</td><td className="tabular">{money(r.taxable)}</td><td className="tabular">{money(r.tax)}</td></tr>)}
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
