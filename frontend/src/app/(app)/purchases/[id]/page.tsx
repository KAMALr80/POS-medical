"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Tag } from "lucide-react";
import { BatchLabels } from "@/components/inventory/BatchLabels";
import { useApi } from "@/hooks/useApi";
import { Button, Card, PageHeader, Spinner, StatusBadge, Table } from "@/components/ui";
import { date, expiry, money } from "@/lib/format";
import type { Purchase } from "@/lib/types";

export default function PurchaseDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: p, loading } = useApi<Purchase>(`/purchases/${id}`);
  const [labels, setLabels] = useState<{ id: number; qty: number } | null>(null);
  if (loading || !p) return <Spinner />;
  return (
    <div className="space-y-4">
      <Link href="/purchases" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Purchases</Link>
      <PageHeader title={p.purchase_no} subtitle={`${p.supplier?.name} · Invoice ${p.supplier_invoice_no ?? "—"} · ${date(p.invoice_date)}`} actions={<StatusBadge status={p.payment_status} />} />
      <Card>
        <Table head={["Product", "Batch", "Expiry", "Qty", "Free", "Rate", "MRP", "GST", "Tax", "Total", ""]}>
          {p.items?.map((i) => (
            <tr key={i.id}>
              <td className="font-medium">{i.product?.name}</td><td>{i.batch_id ? <Link href={`/inventory/batches/${i.batch_id}`} className="font-mono text-teal-700 hover:underline">{i.batch_no}</Link> : i.batch_no}</td><td>{expiry(i.expiry_date)}</td><td>{i.quantity}</td><td>{i.free_quantity}</td>
              <td className="tabular">{money(i.purchase_price)}</td><td className="tabular">{money(i.mrp)}</td><td>{i.gst_rate}%</td><td className="tabular">{money(i.tax_amount)}</td><td className="tabular font-medium">{money(i.line_total)}</td>
              <td>{i.batch_id && <Button size="sm" variant="ghost" onClick={() => setLabels({ id: i.batch_id!, qty: i.quantity + i.free_quantity })}><Tag className="h-3.5 w-3.5" />Labels</Button>}</td>
            </tr>
          ))}
        </Table>
        <div className="ml-auto max-w-xs space-y-1 p-4 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span className="tabular">{money(p.subtotal)}</span></div>
          <div className="flex justify-between"><span>GST</span><span className="tabular">{money(p.tax_total)}</span></div>
          <div className="flex justify-between"><span>Discount</span><span className="tabular">− {money(p.discount)}</span></div>
          <div className="flex justify-between border-t pt-1 font-semibold"><span>Total</span><span className="tabular">{money(p.grand_total)}</span></div>
          <div className="flex justify-between text-slate-500"><span>Paid</span><span className="tabular">{money(p.paid_amount)}</span></div>
        </div>
      </Card>
      {labels && <BatchLabels batchId={labels.id} defaultCount={labels.qty} onClose={() => setLabels(null)} />}
    </div>
  );
}
