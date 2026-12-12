"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, ScanBarcode, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useApi, useDebounce } from "@/hooks/useApi";
import { useBarcodeWedge } from "@/hooks/useBarcodeWedge";
import { Button, Card, Field, Input, PageHeader, Select, Table } from "@/components/ui";
import { money, round2, today } from "@/lib/format";
import type { Paginated, Product, Supplier } from "@/lib/types";

interface Line { product: Product; batch_no: string; expiry_date: string; mfg_date: string; quantity: number; free_quantity: number; purchase_price: number; mrp: number; gst_rate: number }

export default function NewPurchase() {
  const router = useRouter();
  const { data: suppliers } = useApi<Supplier[]>("/suppliers", { all: 1 });
  const [supplierId, setSupplierId] = useState("");
  const [invNo, setInvNo] = useState("");
  const [invDate, setInvDate] = useState(today());
  const [discount, setDiscount] = useState(0);
  const [paid, setPaid] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [q, setQ] = useState("");
  const dq = useDebounce(q, 250);
  const { data: found } = useApi<Paginated<Product>>(dq ? "/products" : null, { search: dq, per_page: 8 });
  const [busy, setBusy] = useState(false);

  const addProduct = (p: Product) => {
    setLines((l) => [...l, { product: p, batch_no: "", expiry_date: "", mfg_date: "", quantity: 10, free_quantity: 0, purchase_price: 0, mrp: Number(p.current_mrp ?? 0), gst_rate: p.gst_rate }]);
    setQ("");
  };
  useBarcodeWedge(async (code) => {
    try { addProduct(await api.get<Product>(`/pos/lookup/${code}`)); }
    catch {
      const r = await api.get<Paginated<Product>>("/products", { search: code });
      if (r.data[0]) addProduct(r.data[0]); else toast.error(`No product with barcode ${code}. Create it in Inventory first.`);
    }
  });

  const upd = (i: number, patch: Partial<Line>) => setLines((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const calc = (l: Line) => { const base = round2(l.purchase_price * l.quantity); const tax = round2((base * l.gst_rate) / 100); return { base, tax, total: base + tax }; };
  const sub = lines.reduce((a, l) => a + calc(l).base, 0);
  const tax = lines.reduce((a, l) => a + calc(l).tax, 0);
  const grand = round2(sub + tax - discount);

  const save = async () => {
    if (!supplierId) return toast.error("Select a supplier");
    if (!lines.length) return toast.error("Add at least one item");
    if (lines.some((l) => !l.batch_no || !l.expiry_date)) return toast.error("Batch no and expiry are required for every line");
    setBusy(true);
    try {
      const p = await api.post<{ id: number; purchase_no: string }>("/purchases", {
        supplier_id: Number(supplierId), supplier_invoice_no: invNo, invoice_date: invDate, discount, paid_amount: paid,
        items: lines.map((l) => ({ product_id: l.product.id, batch_no: l.batch_no.trim().toUpperCase(), expiry_date: l.expiry_date, mfg_date: l.mfg_date || null, quantity: l.quantity, free_quantity: l.free_quantity, purchase_price: l.purchase_price, mrp: l.mrp, gst_rate: l.gst_rate })),
      });
      toast.success(`${p.purchase_no} saved — stock updated`);
      router.push(`/purchases/${p.id}`);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="New purchase / stock in" subtitle="Enter the supplier invoice. Scan barcodes to add lines quickly." />
      <Card className="grid gap-3 p-4 md:grid-cols-4">
        <Field label="Supplier *">
          <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Select…</option>{suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </Field>
        <Field label="Supplier invoice no"><Input value={invNo} onChange={(e) => setInvNo(e.target.value)} /></Field>
        <Field label="Invoice date"><Input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} /></Field>
        <div className="relative">
          <Field label="Add product"><Input placeholder="Search or scan…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          {dq && found && found.data.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
              {found.data.map((p) => <button key={p.id} onClick={() => addProduct(p)} className="block w-full px-3 py-2 text-left text-sm hover:bg-teal-50">{p.name}<span className="ml-1 text-xs text-slate-400">{p.pack_size}</span></button>)}
            </div>
          )}
        </div>
      </Card>

      <Card>
        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-sm text-slate-400"><ScanBarcode className="h-10 w-10" />Scan or search products to add invoice lines</div>
        ) : (
          <Table head={["Product", "Batch no *", "Mfg", "Expiry *", "Qty", "Free", "Rate (excl. GST)", "MRP", "GST %", "Total", ""]}>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="font-medium">{l.product.name}<div className="text-xs text-slate-400">{l.product.pack_size}</div></td>
                <td><Input value={l.batch_no} onChange={(e) => upd(i, { batch_no: e.target.value })} className="w-28" /></td>
                <td><Input type="month" value={l.mfg_date.slice(0, 7)} onChange={(e) => upd(i, { mfg_date: e.target.value ? `${e.target.value}-01` : "" })} className="w-36" /></td>
                <td><Input type="month" value={l.expiry_date.slice(0, 7)} onChange={(e) => { const [y, m] = e.target.value.split("-").map(Number); upd(i, { expiry_date: e.target.value ? new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) : "" }); }} className="w-36" /></td>
                <td><Input type="number" min={1} value={l.quantity} onChange={(e) => upd(i, { quantity: Number(e.target.value) })} className="w-20" /></td>
                <td><Input type="number" min={0} value={l.free_quantity} onChange={(e) => upd(i, { free_quantity: Number(e.target.value) })} className="w-16" /></td>
                <td><Input type="number" min={0} step="0.01" value={l.purchase_price} onChange={(e) => upd(i, { purchase_price: Number(e.target.value) })} className="w-24" /></td>
                <td><Input type="number" min={0} step="0.01" value={l.mrp} onChange={(e) => upd(i, { mrp: Number(e.target.value) })} className="w-24" /></td>
                <td><Select value={l.gst_rate} onChange={(e) => upd(i, { gst_rate: Number(e.target.value) })} className="w-20">{[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}</option>)}</Select></td>
                <td className="tabular font-medium">{money(calc(l).total)}</td>
                <td><button onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600" aria-label="Remove"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </Table>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 p-4">
          <Button variant="secondary" size="sm" onClick={() => document.querySelector<HTMLInputElement>("input[placeholder='Search or scan…']")?.focus()}><Plus className="h-4 w-4" />Add line</Button>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <span>Subtotal</span><span className="tabular text-right">{money(sub)}</span>
            <span>GST (input credit)</span><span className="tabular text-right">{money(tax)}</span>
            <span>Discount</span><Input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-28 py-1 text-right" />
            <span className="font-semibold">Grand total</span><span className="tabular text-right font-semibold">{money(grand)}</span>
            <span>Paid now</span><Input type="number" min={0} value={paid} onChange={(e) => setPaid(Number(e.target.value))} className="w-28 py-1 text-right" />
          </div>
        </div>
      </Card>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button size="lg" onClick={save} loading={busy}>Save purchase & update stock</Button>
      </div>
    </div>
  );
}
