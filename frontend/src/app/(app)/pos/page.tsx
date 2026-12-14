"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera, CheckCircle2, FileText, Minus, PauseCircle, Pill, Play, Plus, Printer, ScanBarcode, Search, ShieldAlert, Trash2, User, X,
} from "lucide-react";
import { api } from "@/lib/api";
import { addBatchToCart, addToCart, cartTotals, CartLine, fefoBatches, lineCalc } from "@/lib/cart";
import { expiry, daysUntil, money, num } from "@/lib/format";
import type { Batch, Customer, Doctor, Payment, Product, Sale } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { useBarcodeWedge } from "@/hooks/useBarcodeWedge";
import { useApi, useDebounce } from "@/hooks/useApi";
import { CameraScanner } from "@/components/CameraScanner";
import { PaymentModal } from "@/components/pos/PaymentModal";
import { BatchPicker } from "@/components/pos/BatchPicker";
import { Badge, Button, Card, Field, Input, Modal, ScheduleBadge, Select, cx } from "@/components/ui";

interface HeldBill { id: string; at: string; cart: CartLine[]; customer: Customer | null; label: string }

function beep(ok = true) {
  try {
    const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = ok ? 1200 : 300; g.gain.value = 0.05; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + (ok ? 0.08 : 0.25));
  } catch { /* audio not available */ }
}

export default function PosPage() {
  const { settings } = useAuth();
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [hi, setHi] = useState(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [walkin, setWalkin] = useState({ name: "", phone: "" });
  const [custOpen, setCustOpen] = useState(false);
  const [doctorId, setDoctorId] = useState<string>("");
  const [rxNo, setRxNo] = useState("");
  const [billDisc, setBillDisc] = useState(0);
  // Pages render only on the client after auth loads (see AppShell), so localStorage is available.
  const [held, setHeld] = useState<HeldBill[]>(() => (typeof window === "undefined" ? [] : JSON.parse(localStorage.getItem("pos_held") || "[]")));
  const [heldOpen, setHeldOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dq = useDebounce(query, 200);
  const { data: doctors } = useApi<Doctor[]>("/doctors", { all: 1 });

  const saveHeld = (h: HeldBill[]) => { setHeld(h); localStorage.setItem("pos_held", JSON.stringify(h)); };

  useEffect(() => {
    if (!dq.trim()) return;
    let live = true;
    api.get<Product[]>("/pos/search", { q: dq }).then((r) => { if (live) { setResults(r); setHi(0); } }).catch(() => {});
    return () => { live = false; };
  }, [dq]);
  const shown = query.trim() ? results : [];

  const [picker, setPicker] = useState<Product | null>(null);
  const batchMode = settings.batch_selection === "fefo" ? "fefo" : "ask";
  const nearDays = Number(settings.near_expiry_sale_days ?? 30) || 30;
  const cartRef = useRef(cart);
  useEffect(() => { cartRef.current = cart; }, [cart]);
  const inCart = useCallback((batchId: number) => cartRef.current.find((l) => l.batch.id === batchId)?.quantity ?? 0, []);

  const afterAdd = () => { setQuery(""); setResults([]); searchRef.current?.focus(); };

  /** Add the exact batch the pharmacist is holding. */
  const addBatch = useCallback((p: Product, b: Batch, qty = 1) => {
    const r = addBatchToCart(cartRef.current, p, b, qty, billDisc);
    if (r.error) { toast.error(r.error); beep(false); return; }
    setCart(r.cart); beep(true);
    const days = daysUntil(b.expiry_date);
    if (days <= nearDays) toast.warning(`${p.name}: batch ${b.batch_no} expires in ${days} days (${expiry(b.expiry_date)}). Inform the customer.`);
    afterAdd();
  }, [billDisc, nearDays]);

  /** Product without a known batch: ask which batch when there are several, otherwise FEFO. */
  const add = useCallback((p: Product, qty = 1) => {
    const available = fefoBatches(p).filter((b) => b.quantity - inCart(b.id) > 0);
    if (batchMode === "ask" && available.length > 1) { setPicker(p); afterAdd(); return; }
    const r = addToCart(cartRef.current, p, qty, billDisc);
    if (r.error) { toast.error(r.error); beep(false); } else beep(true);
    setCart(r.cart);
    afterAdd();
  }, [billDisc, batchMode, inCart]);

  const scan = useCallback(async (code: string) => {
    try {
      const p = await api.get<Product>("/pos/lookup", { code: code.trim() });
      if (p.scan_notice) toast.warning(p.scan_notice, { duration: 6000 });
      const exact = p.matched_batch_id ? p.sellable_batches?.find((b) => b.id === p.matched_batch_id) : undefined;
      if (exact) {
        addBatch(p, exact);
        toast.success(`Added ${p.name} · batch ${exact.batch_no} · exp ${expiry(exact.expiry_date)}`, { duration: 1800 });
      } else {
        add(p);
      }
    } catch (e) {
      beep(false);
      toast.error((e as Error).message, { duration: 6000 });
    }
  }, [add, addBatch]);

  useBarcodeWedge(scan, !payOpen && !done && !cameraOpen && !picker);

  const totals = cartTotals(cart);
  /** render-time version of inCart (reads state, not the ref) */
  const qtyInBill = (batchId: number) => cart.find((l) => l.batch.id === batchId)?.quantity ?? 0;
  const rxLevel = cart.some((l) => ["H1", "X"].includes(l.product.schedule)) ? "mandatory" : cart.some((l) => l.product.requires_prescription) ? "advised" : null;
  const rxMissing = rxLevel === "mandatory" && !doctorId && !rxNo.trim();

  const setQty = (key: string, q: number) => setCart((c) => c.map((l) => {
    if (l.key !== key) return l;
    const max = l.batch.quantity;
    if (q > max) { toast.error(`Only ${max} in batch ${l.batch.batch_no}. Add again to use the next batch.`); return { ...l, quantity: max }; }
    return { ...l, quantity: Math.max(1, q) };
  }));
  const changeBatch = (key: string, batchId: number) => setCart((c) => c.map((l) => {
    if (l.key !== key) return l;
    const b = l.product.sellable_batches?.find((x) => x.id === batchId);
    return b ? { ...l, batch: b, key: `${l.product.id}-${b.id}`, quantity: Math.min(l.quantity, b.quantity) } : l;
  }));
  const remove = (key: string) => setCart((c) => c.filter((l) => l.key !== key));
  const applyBillDisc = (d: number) => { setBillDisc(d); setCart((c) => c.map((l) => ({ ...l, discount_percent: d }))); };

  const reset = () => {
    setCart([]); setCustomer(null); setWalkin({ name: "", phone: "" }); setDoctorId(""); setRxNo(""); setBillDisc(0); setDone(null);
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  const hold = () => {
    if (!cart.length) return;
    saveHeld([{ id: crypto.randomUUID(), at: new Date().toISOString(), cart, customer, label: customer?.name || walkin.name || `Bill ${held.length + 1}` }, ...held]);
    reset(); toast.info("Bill put on hold");
  };
  const recall = (h: HeldBill) => { setCart(h.cart); setCustomer(h.customer); saveHeld(held.filter((x) => x.id !== h.id)); setHeldOpen(false); };

  const openPay = () => {
    if (!cart.length) return toast.error("Cart is empty — scan or search a medicine.");
    if (rxMissing) return toast.error("Schedule H1/X medicine in cart: select a doctor or enter the prescription number.");
    setPayOpen(true);
  };

  const complete = async (payments: Payment[]) => {
    setBusy(true);
    try {
      const sale = await api.post<Sale>("/sales", {
        customer_id: customer?.id ?? null,
        customer_name: customer ? null : walkin.name || null,
        customer_phone: customer ? null : walkin.phone || null,
        doctor_id: doctorId ? Number(doctorId) : null,
        prescription_no: rxNo || null,
        items: cart.map((l) => ({ product_id: l.product.id, batch_id: l.batch.id, quantity: l.quantity, discount_percent: l.discount_percent })),
        payments,
      });
      setPayOpen(false); setDone(sale); beep(true);
    } catch (e) {
      toast.error((e as Error).message); beep(false);
    } finally { setBusy(false); }
  };

  const printInvoice = (format: "a4" | "thermal") => done && window.open(`/invoice/${done.id}?format=${format}&print=1`, "_blank", "width=900,height=900");

  // keyboard shortcuts
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "F4") { e.preventDefault(); setCameraOpen(true); }
      if (e.key === "F8") { e.preventDefault(); hold(); }
      if (e.key === "F9") { e.preventDefault(); if (!payOpen && !done) openPay(); }
      if (done && e.key === "Enter") { e.preventDefault(); reset(); }
      if (done && (e.key === "p" || e.key === "P")) { e.preventDefault(); printInvoice("thermal"); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  return (
    <div className="-m-4 flex h-[calc(100vh-0px)] flex-col gap-3 p-3 lg:-m-6 lg:flex-row lg:p-4">
      {/* LEFT: search + cart */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Card className="p-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <Input ref={searchRef} autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Scan barcode or search medicine / salt (F2)…" className="h-12 pl-10 text-base"
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, shown.length - 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                  if (e.key === "Escape") { setQuery(""); setResults([]); }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (shown[hi]) add(shown[hi]);
                    else if (/^[\w-]{4,}$/.test(query.trim())) scan(query.trim()).then(() => setQuery(""));
                  }
                }} />
              {shown.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                  {shown.map((p, i) => {
                    const stock = num(p.total_stock);
                    return (
                      <button key={p.id} onMouseEnter={() => setHi(i)} onClick={() => add(p)}
                        className={cx("flex w-full items-center gap-3 border-b border-slate-50 px-4 py-2.5 text-left", i === hi && "bg-teal-50")}>
                        <Pill className="h-4 w-4 shrink-0 text-teal-600" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2"><span className="font-medium text-slate-900">{p.name}</span><ScheduleBadge schedule={p.schedule} /></div>
                          <div className="truncate text-xs text-slate-500">{p.generic_name} · {p.pack_size} · Rack {p.rack_location ?? "—"}</div>
                        </div>
                        <div className="text-right">
                          <div className="tabular text-sm font-semibold">{money(p.current_mrp)}</div>
                          <div className={cx("text-xs", stock === 0 ? "text-rose-600" : stock <= p.reorder_level ? "text-amber-600" : "text-slate-500")}>{stock === 0 ? "Out of stock" : `${stock} in stock`}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <Button variant="secondary" className="h-12" onClick={() => setCameraOpen(true)} title="Scan with camera (F4)"><Camera className="h-5 w-5" /><span className="hidden sm:inline">Camera</span></Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1"><ScanBarcode className="h-3.5 w-3.5 text-teal-600" />USB/Bluetooth scanner ready — just scan</span>
            <span>F2 search · F4 camera · F8 hold · F9 pay</span>
          </div>
        </Card>

        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-auto">
            {cart.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-slate-400">
                <ScanBarcode className="h-14 w-14" />
                <p className="text-sm">Scan a medicine barcode or search to start billing</p>
                <p className="text-xs">Tip: try searching “para”, “azith” or “insulin”</p>
              </div>
            ) : (
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Medicine</th><th className="px-3 py-2">Batch / Exp</th><th className="px-3 py-2 text-center">Qty</th><th className="px-3 py-2 text-right">MRP</th><th className="px-3 py-2 text-center">Disc %</th><th className="px-3 py-2 text-right">GST</th><th className="px-3 py-2 text-right">Amount</th><th /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.map((l, i) => {
                    const c = lineCalc(l);
                    const days = daysUntil(l.batch.expiry_date);
                    return (
                      <tr key={l.key} className="align-middle">
                        <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                        <td className="min-w-44 px-3 py-2">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900">{l.product.name}<ScheduleBadge schedule={l.product.schedule} /></div>
                          <div className="text-xs text-slate-500">{l.product.generic_name} · {l.product.pack_size}</div>
                        </td>
                        <td className="px-3 py-2">
                          {(l.product.sellable_batches?.length ?? 0) > 1 ? (
                            <Select value={l.batch.id} onChange={(e) => changeBatch(l.key, Number(e.target.value))} className="w-48 py-1 text-xs">
                              {fefoBatches(l.product).map((b) => <option key={b.id} value={b.id}>{b.batch_no} · Exp {expiry(b.expiry_date)} · {b.quantity} left</option>)}
                            </Select>
                          ) : <div className="text-xs">{l.batch.batch_no}</div>}
                          <div className={cx("mt-0.5 text-xs font-medium", days <= nearDays ? "text-rose-600" : days <= 90 ? "text-amber-600" : "text-slate-500")}>Exp {expiry(l.batch.expiry_date)}{days <= 90 && ` · ${days}d left`}</div>
                          {days <= nearDays && <div className="mt-0.5"><Badge tone="red">Short expiry — tell customer</Badge></div>}
                          {(() => {
                            const older = fefoBatches(l.product).find((b) => b.expiry_date < l.batch.expiry_date && b.quantity - qtyInBill(b.id) > 0);
                            return older ? <div className="mt-0.5 max-w-48 text-[11px] leading-tight text-amber-700">Older batch {older.batch_no} (exp {expiry(older.expiry_date)}) still in stock — sell that first if the pack matches</div> : null;
                          })()}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => setQty(l.key, l.quantity - 1)} className="rounded border border-slate-200 p-1 hover:bg-slate-100" aria-label="Decrease"><Minus className="h-3 w-3" /></button>
                            <input value={l.quantity} onChange={(e) => setQty(l.key, Number(e.target.value) || 1)} className="tabular w-12 rounded border border-slate-200 py-1 text-center" aria-label="Quantity" />
                            <button onClick={() => setQty(l.key, l.quantity + 1)} className="rounded border border-slate-200 p-1 hover:bg-slate-100" aria-label="Increase"><Plus className="h-3 w-3" /></button>
                          </div>
                          <div className="mt-0.5 text-center text-[11px] text-slate-400">{l.product.unit}</div>
                        </td>
                        <td className="tabular px-3 py-2 text-right">{money(l.batch.selling_price)}</td>
                        <td className="px-3 py-2 text-center">
                          <input type="number" min={0} max={100} value={l.discount_percent}
                            onChange={(e) => setCart((cc) => cc.map((x) => (x.key === l.key ? { ...x, discount_percent: Math.min(100, Math.max(0, Number(e.target.value))) } : x)))}
                            className="tabular w-14 rounded border border-slate-200 py-1 text-center" aria-label="Discount percent" />
                        </td>
                        <td className="tabular px-3 py-2 text-right text-xs text-slate-500">{l.product.gst_rate}%<br />{money(c.tax)}</td>
                        <td className="tabular px-3 py-2 text-right font-semibold">{money(c.net)}</td>
                        <td className="px-2 py-2"><button onClick={() => remove(l.key)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Remove"><Trash2 className="h-4 w-4" /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
            <span>{cart.length} line(s) · {totals.items} unit(s)</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setHeldOpen(true)}><Play className="h-3.5 w-3.5" />Held bills ({held.length})</Button>
              <Button size="sm" variant="ghost" onClick={hold} disabled={!cart.length}><PauseCircle className="h-3.5 w-3.5" />Hold (F8)</Button>
              <Button size="sm" variant="ghost" onClick={() => confirm("Clear the current bill?") && reset()} disabled={!cart.length}><X className="h-3.5 w-3.5" />Clear</Button>
            </div>
          </div>
        </Card>
      </div>

      {/* RIGHT: customer, prescription, totals */}
      <div className="flex w-full shrink-0 flex-col gap-3 lg:w-[360px]">
        <Card className="p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><User className="h-4 w-4" />Customer</span>
            <Button size="sm" variant="ghost" onClick={() => setCustOpen(true)}>{customer ? "Change" : "Find / add"}</Button>
          </div>
          {customer ? (
            <div className="flex items-start justify-between rounded-lg bg-teal-50 px-3 py-2">
              <div>
                <div className="font-medium text-slate-900">{customer.name}</div>
                <div className="text-xs text-slate-600">{customer.phone} · {customer.loyalty_points} pts</div>
                {num(customer.credit_balance) > 0 && <div className="text-xs font-medium text-amber-700">Due: {money(customer.credit_balance)}</div>}
              </div>
              <button onClick={() => setCustomer(null)} className="text-slate-400 hover:text-slate-700" aria-label="Remove customer"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Name (walk-in)" value={walkin.name} onChange={(e) => setWalkin({ ...walkin, name: e.target.value })} />
              <Input placeholder="Mobile" inputMode="tel" value={walkin.phone} onChange={(e) => setWalkin({ ...walkin, phone: e.target.value.replace(/[^\d+]/g, "") })} />
            </div>
          )}
        </Card>

        <Card className={cx("p-3", rxMissing && "ring-2 ring-rose-400")}>
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <FileText className="h-4 w-4" />Prescription
            {rxLevel === "mandatory" && <Badge tone="red"><ShieldAlert className="h-3 w-3" />Required (H1/X)</Badge>}
            {rxLevel === "advised" && <Badge tone="amber">Sch H in bill</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              <option value="">Doctor…</option>
              {doctors?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <Input placeholder="Rx no." value={rxNo} onChange={(e) => setRxNo(e.target.value)} />
          </div>
        </Card>

        <Card className="flex flex-1 flex-col p-4">
          <div className="space-y-1.5 text-sm">
            <Row label="Gross (MRP incl. GST)" value={money(totals.gross)} />
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Bill discount %</span>
              <input type="number" min={0} max={100} value={billDisc} onChange={(e) => applyBillDisc(Math.min(100, Math.max(0, Number(e.target.value))))} className="tabular w-16 rounded border border-slate-200 px-2 py-0.5 text-right" aria-label="Bill discount percent" />
            </div>
            <Row label="Discount" value={`− ${money(totals.discount)}`} />
            <Row label="Taxable value" value={money(totals.taxable)} muted />
            <Row label="CGST" value={money(totals.cgst)} muted />
            <Row label="SGST" value={money(totals.sgst)} muted />
            <Row label="Round off" value={money(totals.roundOff)} muted />
          </div>
          <div className="mt-3 flex items-end justify-between border-t border-dashed border-slate-300 pt-3">
            <span className="text-sm font-medium text-slate-600">Net payable</span>
            <span className="tabular text-3xl font-bold text-slate-900">{money(totals.grand)}</span>
          </div>
          <div className="mt-auto pt-4">
            <Button size="lg" variant="success" className="h-14 w-full text-lg" onClick={openPay} disabled={!cart.length}>Collect payment (F9)</Button>
          </div>
        </Card>
      </div>

      {cameraOpen && <CameraScanner open={cameraOpen} onClose={() => setCameraOpen(false)} onScan={scan} />}
      {payOpen && <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} total={totals.grand} upiId={settings.upi_id} storeName={settings.store_name}
        hasCustomer={!!customer} busy={busy} onConfirm={complete} />}
      {picker && (
        <BatchPicker product={picker} inCart={qtyInBill} nearDays={nearDays} onClose={() => setPicker(null)}
          onPick={(b) => { const p = picker; setPicker(null); addBatch(p, b); }} />
      )}
      <CustomerPicker open={custOpen} onClose={() => setCustOpen(false)} onPick={(c) => { setCustomer(c); setCustOpen(false); }} />

      <Modal open={heldOpen} onClose={() => setHeldOpen(false)} title="Held bills" size="sm">
        {held.length === 0 ? <p className="text-sm text-slate-500">No bills on hold.</p> : (
          <ul className="divide-y divide-slate-100">
            {held.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2 text-sm">
                <div><div className="font-medium">{h.label}</div><div className="text-xs text-slate-500">{h.cart.length} items · {money(cartTotals(h.cart).grand)} · {new Date(h.at).toLocaleTimeString("en-IN")}</div></div>
                <div className="flex gap-1">
                  <Button size="sm" onClick={() => recall(h)} disabled={cart.length > 0} title={cart.length ? "Finish or hold the current bill first" : ""}>Recall</Button>
                  <Button size="sm" variant="ghost" onClick={() => saveHeld(held.filter((x) => x.id !== h.id))} aria-label="Discard"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <Modal open={!!done} onClose={reset} title="Sale completed" size="sm"
        footer={<Button size="lg" onClick={reset} autoFocus>New bill (Enter)</Button>}>
        {done && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <div className="mt-2 text-sm text-slate-500">Invoice</div>
            <div className="text-lg font-semibold">{done.invoice_no}</div>
            <div className="tabular mt-1 text-2xl font-bold">{money(done.grand_total)}</div>
            {done.change_amount > 0 && <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">Return change <b className="tabular text-xl">{money(done.change_amount)}</b></div>}
            {done.due_amount > 0 && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Added to credit: <b>{money(done.due_amount)}</b></div>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => printInvoice("thermal")}><Printer className="h-4 w-4" />Receipt (P)</Button>
              <Button variant="secondary" onClick={() => printInvoice("a4")}><FileText className="h-4 w-4" />A4 invoice</Button>
            </div>
            <button className="mt-3 text-xs text-teal-700 hover:underline" onClick={() => router.push(`/sales/${done.id}`)}>Open sale details</button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return <div className={cx("flex justify-between", muted ? "text-xs text-slate-500" : "text-slate-700")}><span>{label}</span><span className="tabular">{value}</span></div>;
}

function CustomerPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (c: Customer) => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounce(q, 250);
  const { data } = useApi<{ data: Customer[] }>(open ? "/customers" : null, { search: dq, per_page: 8 });
  const [form, setForm] = useState({ name: "", phone: "" });
  const [saving, setSaving] = useState(false);

  const create = async () => {
    setSaving(true);
    try { onPick(await api.post<Customer>("/customers", form)); setForm({ name: "", phone: "" }); }
    catch (e) { toast.error((e as Error).message); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Select customer" size="sm">
      <Input autoFocus placeholder="Search by name or mobile…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto">
        {data?.data.map((c) => (
          <li key={c.id}>
            <button className="flex w-full justify-between px-2 py-2 text-left text-sm hover:bg-slate-50" onClick={() => onPick(c)}>
              <span><span className="font-medium">{c.name}</span><span className="ml-2 text-slate-500">{c.phone}</span></span>
              {num(c.credit_balance) > 0 && <Badge tone="amber">Due {money(c.credit_balance)}</Badge>}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="mb-2 text-xs font-medium text-slate-500">New customer</div>
        <div className="flex gap-2">
          <Field label="Name" className="flex-1"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Mobile" className="flex-1"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        </div>
        <Button className="mt-2 w-full" onClick={create} loading={saving} disabled={!form.name}>Add & select</Button>
      </div>
    </Modal>
  );
}
