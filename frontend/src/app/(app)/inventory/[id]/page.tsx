"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Printer, SlidersHorizontal, Tag } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Barcode } from "@/components/Barcode";
import { ProductForm } from "@/components/inventory/ProductForm";
import { BatchLabels } from "@/components/inventory/BatchLabels";
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, ScheduleBadge, Select, Spinner, Table } from "@/components/ui";
import { dateTime, expiry, money } from "@/lib/format";
import type { Batch, Product } from "@/lib/types";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: p, loading, reload } = useApi<Product>(`/products/${id}`);
  const [edit, setEdit] = useState(false);
  const [adjust, setAdjust] = useState<Batch | null>(null);
  const [labels, setLabels] = useState(false);
  const [batchLabels, setBatchLabels] = useState<number | null>(null);

  if (loading || !p) return <Spinner />;
  const live = p.batches?.filter((b) => b.quantity > 0) ?? [];
  const total = live.filter((b) => !b.is_expired).reduce((a, b) => a + b.quantity, 0);

  return (
    <div className="space-y-4">
      <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Inventory</Link>
      <PageHeader title={p.name} subtitle={`${p.generic_name ?? ""} · ${p.manufacturer?.name ?? ""}`}
        actions={<>
          <Button variant="secondary" onClick={() => setLabels(true)}><Printer className="h-4 w-4" />Barcode labels</Button>
          <Button variant="secondary" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
        </>} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 text-sm md:col-span-2">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-3">
            {[
              ["Category", p.category?.name], ["Dosage form", p.dosage_form], ["Strength", p.strength], ["Pack size", p.pack_size], ["Unit", p.unit],
              ["HSN", p.hsn_code], ["GST", `${p.gst_rate}%`], ["Rack", p.rack_location], ["Reorder level", p.reorder_level], ["SKU", p.sku],
            ].map(([k, v]) => <div key={String(k)}><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium">{v ?? "—"}</dd></div>)}
            <div><dt className="text-xs text-slate-500">Schedule</dt><dd><ScheduleBadge schedule={p.schedule} /> {p.requires_prescription && <Badge tone="amber">Rx</Badge>}</dd></div>
          </dl>
        </Card>
        <Card className="flex flex-col items-center justify-center p-4">
          {p.barcode ? <Barcode value={p.barcode} /> : <span className="text-sm text-slate-400">No barcode</span>}
          <div className="mt-2 text-sm text-slate-500">Sellable stock</div>
          <div className="tabular text-3xl font-bold">{total} <span className="text-base font-normal text-slate-500">{p.unit}</span></div>
        </Card>
      </div>

      <Card title="Batches — each delivery is kept separately with its own expiry (earliest expiry is sold first)">
        {!p.batches?.length ? <Empty>No batches yet — add stock via a purchase.</Empty> : (
          <Table head={["Batch", "Expiry", "Supplier", "Purchase", "MRP", "Selling", "Qty", ""]}>
            {p.batches.map((b) => (
              <tr key={b.id} className={b.quantity === 0 ? "opacity-50" : ""}>
                <td><Link href={`/inventory/batches/${b.id}`} className="font-mono font-medium text-teal-700 hover:underline">{b.batch_no}</Link></td>
                <td>{expiry(b.expiry_date)} {b.is_expired ? <Badge tone="red">Expired</Badge> : (b.days_to_expiry ?? 999) <= 90 ? <Badge tone="amber">{b.days_to_expiry}d</Badge> : null}</td>
                <td>{b.supplier?.name ?? "—"}</td>
                <td className="tabular">{money(b.purchase_price)}</td>
                <td className="tabular">{money(b.mrp)}</td>
                <td className="tabular">{money(b.selling_price)}</td>
                <td className="tabular font-semibold">{b.quantity}</td>
                <td className="whitespace-nowrap"><Button size="sm" variant="ghost" onClick={() => setBatchLabels(b.id)}><Tag className="h-3.5 w-3.5" />Labels</Button><Button size="sm" variant="ghost" onClick={() => setAdjust(b)}><SlidersHorizontal className="h-3.5 w-3.5" />Adjust</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Stock movements (audit trail)">
        {!p.movements?.length ? <Empty>No movements</Empty> : (
          <Table head={["When", "Type", "Batch", "Qty", "Balance", "By", "Note"]}>
            {p.movements.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap text-slate-500">{dateTime(m.created_at)}</td>
                <td><Badge tone={m.quantity > 0 ? "green" : m.type === "sale" ? "blue" : "red"}>{m.type.replace("_", " ")}</Badge></td>
                <td>{m.batch?.batch_no}</td>
                <td className={`tabular font-medium ${m.quantity > 0 ? "text-emerald-700" : "text-rose-700"}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                <td className="tabular">{m.balance_after}</td><td>{m.user?.name}</td><td className="text-slate-500">{m.note}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {edit && <ProductForm open={edit} product={p} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
      <AdjustModal batch={adjust} onClose={() => setAdjust(null)} onDone={() => { setAdjust(null); reload(); }} />
      {batchLabels && <BatchLabels batchId={batchLabels} onClose={() => setBatchLabels(null)} />}
      <LabelModal open={labels} onClose={() => setLabels(false)} product={p} />
    </div>
  );
}

function AdjustModal({ batch, onClose, onDone }: { batch: Batch | null; onClose: () => void; onDone: () => void }) {
  const [type, setType] = useState("adjustment");
  const [qty, setQty] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!batch) return;
    setBusy(true);
    try {
      const q = type === "adjustment" ? qty : -Math.abs(qty);
      await api.post(`/batches/${batch.id}/adjust`, { type, quantity: q, note });
      toast.success("Stock adjusted"); setQty(0); setNote(""); onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!batch} onClose={onClose} title={`Adjust batch ${batch?.batch_no ?? ""}`} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy} disabled={!qty}>Save</Button></>}>
      <p className="mb-3 text-sm text-slate-600">Current quantity: <b>{batch?.quantity}</b></p>
      <div className="space-y-3">
        <Field label="Reason">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="adjustment">Physical count correction (+/-)</option><option value="damaged">Damaged / broken (remove)</option><option value="expired">Expired write-off (remove)</option>
          </Select>
        </Field>
        <Field label={type === "adjustment" ? "Quantity (+ add / − remove)" : "Quantity to remove"}><Input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function LabelModal({ open, onClose, product }: { open: boolean; onClose: () => void; product: Product }) {
  const [count, setCount] = useState(12);
  const print = () => {
    const w = window.open("", "_blank", "width=800,height=800");
    const svg = document.getElementById("label-proto")?.innerHTML ?? "";
    if (!w) return;
    w.document.write(`<html><head><title>Labels</title><style>body{font-family:sans-serif;margin:8mm}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.l{border:1px dashed #ccc;padding:2mm;text-align:center;font-size:10px}.n{font-weight:bold;font-size:11px}</style></head><body><div class="g">${Array.from({ length: count }).map(() => `<div class="l"><div class="n">${product.name}</div><div>MRP ${product.current_mrp ? "₹" + Number(product.current_mrp).toFixed(2) : ""}</div>${svg}</div>`).join("")}</div><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };
  return (
    <Modal open={open} onClose={onClose} title="Print barcode labels" size="sm" footer={<Button onClick={print} disabled={!product.barcode}><Printer className="h-4 w-4" />Print {count} labels</Button>}>
      <div id="label-proto" className="flex justify-center">{product.barcode && <Barcode value={product.barcode} height={36} width={1.4} fontSize={11} />}</div>
      <Field label="Number of labels" className="mt-3"><Input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
    </Modal>
  );
}
