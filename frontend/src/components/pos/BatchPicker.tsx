"use client";

import { useEffect } from "react";
import { CalendarClock, Check } from "lucide-react";
import { Badge, Modal, cx } from "@/components/ui";
import { daysUntil, expiry, money } from "@/lib/format";
import { fefoBatches } from "@/lib/cart";
import type { Batch, Product } from "@/lib/types";

/**
 * Shown when a medicine has more than one batch in stock (e.g. old stock expiring next month and a
 * new delivery). The pharmacist checks the batch/expiry printed on the pack in hand and picks it,
 * so the bill and the stock of each batch stay correct. Keys 1–9 pick, Enter = earliest expiry.
 */
export function BatchPicker({ product, inCart, nearDays, onPick, onClose }: {
  product: Product; inCart: (batchId: number) => number; nearDays: number;
  onPick: (b: Batch) => void; onClose: () => void;
}) {
  const batches = fefoBatches(product);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= batches.length) { e.preventDefault(); onPick(batches[n - 1]); }
      if (e.key === "Enter") { e.preventDefault(); const first = batches.find((b) => b.quantity - inCart(b.id) > 0); if (first) onPick(first); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [batches, inCart, onPick]);

  return (
    <Modal open onClose={onClose} size="md" title={<span className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-teal-600" />Which batch is the pack in hand? — {product.name}</span>}>
      <p className="mb-3 text-sm text-slate-600">
        This medicine has <b>{batches.length} batches</b> in stock. Match the <b>Batch No.</b> and <b>Exp.</b> printed on the strip/box.
        Selling the earliest expiry first (FEFO) is recommended.
      </p>
      <div className="space-y-2">
        {batches.map((b, i) => {
          const days = daysUntil(b.expiry_date);
          const left = b.quantity - inCart(b.id);
          const near = days <= nearDays;
          return (
            <button key={b.id} disabled={left <= 0} onClick={() => onPick(b)}
              className={cx("flex w-full items-center gap-4 rounded-xl border-2 px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                i === 0 ? "border-teal-500 bg-teal-50/60 hover:bg-teal-50" : "border-slate-200 hover:border-teal-400 hover:bg-slate-50")}>
              <kbd className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-sm font-semibold text-slate-600">{i + 1}</kbd>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-semibold text-slate-900">{b.batch_no}</span>
                  {i === 0 && <Badge tone="teal"><Check className="h-3 w-3" />Sell first (FEFO)</Badge>}
                  {near && <Badge tone="red">Short expiry</Badge>}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{left} {product.unit}(s) available{left !== b.quantity && ` (${b.quantity - left} already in bill)`}</div>
              </div>
              <div className="text-right">
                <div className={cx("text-lg font-bold tabular", days <= 30 ? "text-rose-600" : days <= 90 ? "text-amber-600" : "text-slate-800")}>EXP {expiry(b.expiry_date)}</div>
                <div className="text-xs text-slate-500">{days} days left · MRP {money(b.mrp)}</div>
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-400">Tip: medicine packs with a 2D (DataMatrix/QR) code, or MediPOS batch labels, pick the batch automatically when scanned.</p>
    </Modal>
  );
}
