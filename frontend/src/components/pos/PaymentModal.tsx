"use client";

import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Banknote, CreditCard, Plus, QrCode, Trash2, Wallet, BookUser } from "lucide-react";
import { Button, Field, Input, Modal, Select, cx } from "@/components/ui";
import { money, round2 } from "@/lib/format";
import type { Payment, PaymentMethod } from "@/lib/types";

type Mode = "cash" | "upi" | "card" | "split" | "credit";

export function PaymentModal({ open, onClose, total, upiId, storeName, hasCustomer, onConfirm, busy }: {
  open: boolean; onClose: () => void; total: number; upiId?: string | null; storeName?: string | null;
  hasCustomer: boolean; busy: boolean; onConfirm: (payments: Payment[]) => void;
}) {
  // Parent mounts this component only while open, so initial state is fresh for every bill.
  const [mode, setMode] = useState<Mode>("cash");
  const [tendered, setTendered] = useState(String(total));
  const [ref, setRef] = useState("");
  const [split, setSplit] = useState<Payment[]>([{ method: "cash", amount: total }]);

  const cashGiven = Number(tendered) || 0;
  const change = round2(cashGiven - total);
  const splitSum = round2(split.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const quick = useMemo(() => {
    const set = new Set<number>([total]);
    [10, 50, 100, 200, 500, 2000].forEach((n) => set.add(Math.ceil(total / n) * n));
    return [...set].filter((v) => v >= total).sort((a, b) => a - b).slice(0, 6);
  }, [total]);

  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId || "medipos@upi")}&pn=${encodeURIComponent(storeName || "MediPOS")}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent("Medicine bill")}`;

  const payments = (): Payment[] | null => {
    switch (mode) {
      case "cash": return cashGiven >= total ? [{ method: "cash", amount: cashGiven }] : null;
      case "upi": return [{ method: "upi", amount: total, reference: ref || null }];
      case "card": return [{ method: "card", amount: total, reference: ref || null }];
      case "credit": return hasCustomer ? [{ method: "credit", amount: total }] : null;
      case "split": return Math.abs(splitSum - total) < 0.01 || (splitSum > total && split.some((p) => p.method === "cash")) ? split.filter((p) => Number(p.amount) > 0) : null;
    }
  };
  const ready = payments() !== null;

  const tabs: { id: Mode; label: string; icon: typeof Banknote }[] = [
    { id: "cash", label: "Cash", icon: Banknote }, { id: "upi", label: "UPI", icon: QrCode }, { id: "card", label: "Card", icon: CreditCard },
    { id: "split", label: "Split", icon: Wallet }, { id: "credit", label: "Credit", icon: BookUser },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Collect payment" size="md"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" size="lg" disabled={!ready} loading={busy} onClick={() => { const p = payments(); if (p) onConfirm(p); }}>
          Complete sale · {money(total)}
        </Button>
      </>}>
      <div className="mb-4 rounded-xl bg-slate-900 px-4 py-3 text-center text-white">
        <div className="text-xs uppercase tracking-wide text-slate-400">Amount payable</div>
        <div className="tabular text-3xl font-bold">{money(total)}</div>
      </div>

      <div className="mb-4 grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setMode(id)} className={cx("flex flex-col items-center gap-1 rounded-md py-2 text-xs font-medium", mode === id ? "bg-white text-teal-700 shadow" : "text-slate-600 hover:text-slate-900")}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {mode === "cash" && (
        <div className="space-y-3">
          <Field label="Cash received"><Input autoFocus type="number" min={0} value={tendered} onChange={(e) => setTendered(e.target.value)} className="tabular text-lg" onKeyDown={(e) => e.key === "Enter" && ready && onConfirm(payments()!)} /></Field>
          <div className="flex flex-wrap gap-2">
            {quick.map((q) => <Button key={q} variant="secondary" size="sm" onClick={() => setTendered(String(q))}>₹{q}</Button>)}
          </div>
          <div className={cx("rounded-lg px-4 py-3 text-center", change >= 0 ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700")}>
            {change >= 0 ? <>Return change: <b className="tabular text-xl">{money(change)}</b></> : <>Short by <b className="tabular">{money(-change)}</b></>}
          </div>
        </div>
      )}

      {mode === "upi" && (
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-xl border border-slate-200 p-3"><QRCodeSVG value={upiLink} size={190} /></div>
          <p className="text-center text-xs text-slate-500">Customer scans with GPay / PhonePe / Paytm / BHIM.<br />Pays to <b>{upiId || "medipos@upi"}</b></p>
          <Field label="UPI transaction ID (optional)" className="w-full"><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. 4321XXXX9876" /></Field>
        </div>
      )}

      {mode === "card" && (
        <div className="space-y-3">
          <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">Swipe / tap the card on the POS terminal for <b>{money(total)}</b>, then record the approval code.</p>
          <Field label="Card last 4 digits / approval code"><Input autoFocus value={ref} onChange={(e) => setRef(e.target.value)} placeholder="XXXX" /></Field>
        </div>
      )}

      {mode === "split" && (
        <div className="space-y-2">
          {split.map((p, i) => (
            <div key={i} className="flex gap-2">
              <Select value={p.method} onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, method: e.target.value as PaymentMethod } : x)))} className="w-32">
                <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="wallet">Wallet</option>
                {hasCustomer && <option value="credit">Credit</option>}
              </Select>
              <Input type="number" min={0} value={p.amount} onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)))} className="tabular" />
              <Input placeholder="Ref" value={p.reference ?? ""} onChange={(e) => setSplit(split.map((x, j) => (j === i ? { ...x, reference: e.target.value } : x)))} />
              <Button variant="ghost" onClick={() => setSplit(split.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => setSplit([...split, { method: "upi", amount: Math.max(0, round2(total - splitSum)) }])}><Plus className="h-4 w-4" />Add payment</Button>
          <div className={cx("rounded-lg px-3 py-2 text-sm", Math.abs(splitSum - total) < 0.01 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
            Collected {money(splitSum)} of {money(total)} {splitSum < total && `· remaining ${money(total - splitSum)}`}
          </div>
        </div>
      )}

      {mode === "credit" && (
        <div className={cx("rounded-lg px-4 py-3 text-sm", hasCustomer ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-700")}>
          {hasCustomer ? <>The full amount <b>{money(total)}</b> will be added to the customer&apos;s credit (udhaar) balance.</> : "Select a registered customer on the bill to sell on credit."}
        </div>
      )}
    </Modal>
  );
}
