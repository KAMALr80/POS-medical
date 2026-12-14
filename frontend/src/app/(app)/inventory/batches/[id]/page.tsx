"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Tag } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import { BatchLabels } from "@/components/inventory/BatchLabels";
import { Badge, Button, Card, Empty, PageHeader, Spinner, Table } from "@/components/ui";
import { date, dateTime, daysUntil, expiry, money } from "@/lib/format";
import type { BatchTrace } from "@/lib/types";

/** Batch traceability — from supplier to every customer who received it (recalls, expiry queries). */
export default function BatchTracePage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useApi<BatchTrace>(`/batches/${id}/trace`);
  const [labels, setLabels] = useState(false);
  if (loading || !data) return <Spinner />;

  const { batch: b, summary: s } = data;
  const days = daysUntil(b.expiry_date);

  return (
    <div className="space-y-4">
      <Link href={`/inventory/${b.product.id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{b.product.name}</Link>
      <PageHeader title={`Batch ${b.batch_no}`} subtitle={`${b.product.name} · ${b.product.generic_name ?? ""}`}
        actions={<Button variant="secondary" onClick={() => setLabels(true)}><Tag className="h-4 w-4" />Print batch labels</Button>} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 text-sm">
          <div className="text-xs uppercase text-slate-500">Expiry</div>
          <div className={`text-2xl font-bold ${days <= 0 ? "text-rose-600" : days <= 90 ? "text-amber-600" : "text-slate-900"}`}>{expiry(b.expiry_date)}</div>
          <div className="mt-1">{days <= 0 ? <Badge tone="red">Expired {-days} days ago</Badge> : <Badge tone={days <= 90 ? "amber" : "green"}>{days} days left</Badge>}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-slate-500">MRP</span><div className="font-medium">{money(b.mrp)}</div></div>
            <div><span className="text-slate-500">Purchase rate</span><div className="font-medium">{money(b.purchase_price)}</div></div>
            <div><span className="text-slate-500">Mfg</span><div className="font-medium">{b.mfg_date ? expiry(b.mfg_date) : "—"}</div></div>
            <div><span className="text-slate-500">Rack</span><div className="font-medium">{b.product.rack_location ?? "—"}</div></div>
          </div>
        </Card>
        <Card className="p-4 text-sm">
          <div className="text-xs uppercase text-slate-500">Source</div>
          <div className="mt-1 font-medium">{b.supplier?.name ?? "—"}</div>
          <div className="text-xs text-slate-500">{b.supplier?.phone}</div>
          {data.purchase && (
            <div className="mt-2 text-xs">
              <Link href={`/purchases/${data.purchase.id}`} className="font-medium text-teal-700 hover:underline">{data.purchase.purchase_no}</Link>
              <div className="text-slate-500">Supplier invoice {data.purchase.supplier_invoice_no ?? "—"} · {date(data.purchase.invoice_date)}</div>
            </div>
          )}
        </Card>
        <Card className="p-4 text-sm">
          <div className="text-xs uppercase text-slate-500">Stock of this batch</div>
          <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
            <dt className="text-slate-500">Received</dt><dd className="tabular text-right">{s.purchased}</dd>
            <dt className="text-slate-500">Sold</dt><dd className="tabular text-right">{s.sold}</dd>
            <dt className="text-slate-500">Returned</dt><dd className="tabular text-right">{s.returned}</dd>
            <dt className="text-slate-500">Written off</dt><dd className="tabular text-right">{s.written_off}</dd>
            {s.adjusted !== 0 && <><dt className="text-slate-500">Adjusted</dt><dd className="tabular text-right">{s.adjusted}</dd></>}
            <dt className="border-t border-slate-100 pt-1 font-semibold">In stock</dt><dd className="tabular border-t border-slate-100 pt-1 text-right font-semibold">{s.in_stock}</dd>
          </dl>
        </Card>
      </div>

      <Card title={`Sold in ${data.sales.length} invoice(s) · ${s.customers} registered customer(s)`}>
        {data.sales.length === 0 ? <Empty>Not sold yet</Empty> : (
          <Table head={["Invoice", "Date", "Customer", "Mobile", "Doctor", "Qty", "Returned", "Amount"]}>
            {data.sales.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td><Link href={`/sales/${r.sale.id}`} className="font-medium text-teal-700 hover:underline">{r.sale.invoice_no}</Link></td>
                <td className="whitespace-nowrap text-slate-500">{dateTime(r.sale.created_at)}</td>
                <td>{r.sale.customer?.name ?? r.sale.customer_name ?? "Walk-in"}</td>
                <td>{r.sale.customer?.phone ?? r.sale.customer_phone ?? "—"}</td>
                <td>{r.sale.doctor?.name ?? "—"}</td>
                <td className="tabular">{r.quantity}</td>
                <td>{r.returned_quantity > 0 ? <Badge tone="red">{r.returned_quantity}</Badge> : "—"}</td>
                <td className="tabular">{money(r.line_total)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {labels && <BatchLabels batchId={b.id} defaultCount={Math.max(1, s.in_stock)} onClose={() => setLabels(false)} />}
    </div>
  );
}
