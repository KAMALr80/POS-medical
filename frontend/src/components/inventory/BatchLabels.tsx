"use client";

import { useState } from "react";
import { Printer, Tag } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import { Barcode } from "@/components/Barcode";
import { Button, Field, Input, Modal, Spinner } from "@/components/ui";
import { expiry, money } from "@/lib/format";
import type { Batch } from "@/lib/types";

/**
 * Batch-specific shelf/pack stickers. The barcode is "MPB" + batch id, so scanning a stickered pack at the
 * POS bills exactly that batch — useful when old and new stock of the same medicine (same product barcode)
 * sit on the shelf together.
 */
export function BatchLabels({ batchId, defaultCount = 10, onClose }: { batchId: number; defaultCount?: number; onClose: () => void }) {
  const { data } = useApi<{ code: string; batch: Batch & { product: { name: string; unit: string; pack_size?: string } } }>(`/batches/${batchId}/label`);
  const [count, setCount] = useState(defaultCount);

  const print = () => {
    if (!data) return;
    const svg = document.getElementById("batch-label-proto")?.innerHTML ?? "";
    const w = window.open("", "_blank", "width=800,height=800");
    if (!w) return;
    const b = data.batch;
    const one = `<div class="l"><div class="n">${b.product.name}</div><div class="m">B: <b>${b.batch_no}</b> &nbsp; EXP: <b>${expiry(b.expiry_date)}</b></div><div class="m">MRP ${money(b.mrp)}</div>${svg}</div>`;
    w.document.write(`<html><head><title>Batch labels ${b.batch_no}</title><style>body{font-family:sans-serif;margin:6mm}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}.l{border:1px dashed #bbb;padding:1.5mm;text-align:center;font-size:9px;line-height:1.25}.n{font-weight:bold;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}svg{max-width:100%;height:auto}</style></head><body><div class="g">${Array.from({ length: count }).map(() => one).join("")}</div><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  return (
    <Modal open onClose={onClose} size="sm" title={<span className="flex items-center gap-2"><Tag className="h-4 w-4" />Batch labels</span>}
      footer={<Button onClick={print} disabled={!data}><Printer className="h-4 w-4" />Print {count} labels</Button>}>
      {!data ? <Spinner /> : (
        <>
          <div className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs">
            <div className="font-semibold">{data.batch.product.name}</div>
            <div>B: <b>{data.batch.batch_no}</b> · EXP: <b>{expiry(data.batch.expiry_date)}</b> · MRP {money(data.batch.mrp)}</div>
            <div id="batch-label-proto" className="flex justify-center"><Barcode value={data.code} height={32} width={1.3} fontSize={10} /></div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Stick these on the packs of this batch. Scanning the label at billing selects this exact batch automatically.</p>
          <Field label="Number of labels" className="mt-3"><Input type="number" min={1} max={500} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
        </>
      )}
    </Modal>
  );
}
