"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, FileText, Printer, Undo2 } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/components/AuthProvider";
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Spinner, StatusBadge, Table } from "@/components/ui";
import { dateTime, expiry, money } from "@/lib/format";
import type { Sale } from "@/lib/types";

export default function SaleDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: s, loading, reload } = useApi<Sale>(`/sales/${id}`);
  const { can } = useAuth();
  const [retOpen, setRetOpen] = useState(false);

  if (loading || !s) return <Spinner />;
  const returnable = s.items?.some((i) => i.quantity > i.returned_quantity);

  return (
    <div className="space-y-4">
      <Link href="/sales" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Sales</Link>
      <PageHeader title={s.invoice_no} subtitle={`${dateTime(s.created_at)} · billed by ${s.user?.name ?? "—"}`}
        actions={<>
          <a href={`/invoice/${s.id}?format=thermal&print=1`} target="_blank"><Button variant="secondary"><Printer className="h-4 w-4" />Receipt</Button></a>
          <a href={`/invoice/${s.id}?format=a4&print=1`} target="_blank"><Button variant="secondary"><FileText className="h-4 w-4" />A4 invoice</Button></a>
          {can("admin", "pharmacist") && returnable && <Button variant="danger" onClick={() => setRetOpen(true)}><Undo2 className="h-4 w-4" />Return items</Button>}
        </>} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 text-sm">
          <div className="mb-1 text-xs font-medium uppercase text-slate-500">Customer</div>
          <div className="font-medium">{s.customer?.name ?? s.customer_name ?? "Walk-in"}</div>
          <div className="text-slate-500">{s.customer?.phone ?? s.customer_phone}</div>
          {s.doctor && <div className="mt-2"><span className="text-slate-500">Doctor:</span> {s.doctor.name}</div>}
          {s.prescription_no && <div><span className="text-slate-500">Rx:</span> {s.prescription_no}</div>}
        </Card>
        <Card className="p-4 text-sm">
          <div className="mb-1 text-xs font-medium uppercase text-slate-500">Payment</div>
          <div className="flex gap-1"><StatusBadge status={s.payment_status} />{s.status !== "completed" && <StatusBadge status={s.status} />}</div>
          <ul className="mt-2 space-y-0.5">
            {s.payments?.map((p) => <li key={p.id} className="flex justify-between"><span className="uppercase">{p.method} {p.reference && <span className="text-xs text-slate-400">({p.reference})</span>}</span><span className="tabular">{money(p.amount)}</span></li>)}
            {s.due_amount > 0 && <li className="flex justify-between text-amber-700"><span>Credit / due</span><span className="tabular">{money(s.due_amount)}</span></li>}
            {s.change_amount > 0 && <li className="flex justify-between text-slate-500"><span>Change returned</span><span className="tabular">{money(s.change_amount)}</span></li>}
          </ul>
        </Card>
        <Card className="p-4 text-sm">
          <div className="mb-1 text-xs font-medium uppercase text-slate-500">Totals</div>
          <div className="flex justify-between"><span>Taxable</span><span className="tabular">{money(s.taxable_amount)}</span></div>
          <div className="flex justify-between"><span>GST (CGST+SGST)</span><span className="tabular">{money(s.tax_total)}</span></div>
          <div className="flex justify-between"><span>Discount</span><span className="tabular">{money(s.discount_total)}</span></div>
          <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 text-base font-semibold"><span>Grand total</span><span className="tabular">{money(s.grand_total)}</span></div>
        </Card>
      </div>

      <Card title="Items">
        <Table head={["Medicine", "Batch", "Exp", "Qty", "Returned", "Rate", "Disc", "GST", "Amount"]}>
          {s.items?.map((i) => (
            <tr key={i.id}>
              <td className="font-medium">{i.product_name}</td><td>{i.batch_no}</td><td>{expiry(i.expiry_date)}</td><td>{i.quantity}</td>
              <td>{i.returned_quantity > 0 ? <Badge tone="red">{i.returned_quantity}</Badge> : "—"}</td>
              <td className="tabular">{money(i.unit_price)}</td><td className="tabular">{money(i.discount_amount)}</td><td>{i.gst_rate}%</td>
              <td className="tabular font-medium">{money(i.line_total)}</td>
            </tr>
          ))}
        </Table>
      </Card>

      {s.returns && s.returns.length > 0 && (
        <Card title="Returns">
          <Table head={["Return no", "Date", "Refund", "Method", "Reason"]}>
            {s.returns.map((r) => <tr key={r.id}><td className="font-medium">{r.return_no}</td><td>{dateTime(r.created_at)}</td><td className="tabular">{money(r.refund_amount)}</td><td className="uppercase">{r.refund_method}</td><td>{r.reason}</td></tr>)}
          </Table>
        </Card>
      )}

      <ReturnModal sale={s} open={retOpen} onClose={() => setRetOpen(false)} onDone={() => { setRetOpen(false); reload(); }} />
    </div>
  );
}

function ReturnModal({ sale, open, onClose, onDone }: { sale: Sale; open: boolean; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState<Record<number, number>>({});
  const [method, setMethod] = useState("cash");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const refund = sale.items?.reduce((a, i) => a + (i.line_total / i.quantity) * (qty[i.id] || 0), 0) ?? 0;

  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/sales/${sale.id}/return`, { refund_method: method, reason, items: Object.entries(qty).filter(([, q]) => q > 0).map(([k, q]) => ({ sale_item_id: Number(k), quantity: q })) });
      toast.success(`Return recorded. Refund ${money(refund)}`); setQty({}); onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Return against ${sale.invoice_no}`} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={refund <= 0} onClick={submit}>Refund {money(refund)}</Button></>}>
      <Table head={["Medicine", "Batch", "Sold", "Returnable", "Return qty"]}>
        {sale.items?.map((i) => {
          const max = i.quantity - i.returned_quantity;
          return (
            <tr key={i.id}>
              <td>{i.product_name}</td><td>{i.batch_no}</td><td>{i.quantity}</td><td>{max}</td>
              <td><Input type="number" min={0} max={max} disabled={max === 0} value={qty[i.id] ?? 0} onChange={(e) => setQty({ ...qty, [i.id]: Math.min(max, Math.max(0, Number(e.target.value))) })} className="w-20" /></td>
            </tr>
          );
        })}
      </Table>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Refund via">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option>
            {sale.customer_id && <option value="credit">Adjust customer credit</option>}
          </Select>
        </Field>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Doctor changed prescription" /></Field>
      </div>
      <p className="mt-2 text-xs text-slate-500">Returned stock goes back into its original batch (unless that batch has expired).</p>
    </Modal>
  );
}
