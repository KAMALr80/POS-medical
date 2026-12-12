"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { dateTime, expiry, money } from "@/lib/format";
import type { Sale, Settings } from "@/lib/types";
import { Button, Spinner } from "@/components/ui";

interface InvoiceData {
  sale: Sale;
  store: Settings;
  gst_summary: { rate: number; taxable: number; cgst: number; sgst: number; tax: number }[];
  amount_in_words: string;
}

function InvoiceView() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const [format, setFormat] = useState<"a4" | "thermal">(sp.get("format") === "thermal" ? "thermal" : "a4");
  const [data, setData] = useState<InvoiceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<InvoiceData>(`/sales/${id}/invoice`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (data && sp.get("print") === "1") setTimeout(() => window.print(), 400);
  }, [data, sp]);

  if (error) return <p className="p-10 text-center text-rose-600">{error}</p>;
  if (!data) return <Spinner className="py-40" />;

  return (
    <div className="min-h-screen bg-slate-200 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-2">
        <div className="flex gap-1 rounded-lg bg-white p-1 shadow-sm">
          {(["a4", "thermal"] as const).map((f) => (
            <button key={f} onClick={() => setFormat(f)} className={`rounded-md px-3 py-1.5 text-sm ${format === f ? "bg-teal-600 text-white" : "text-slate-600"}`}>
              {f === "a4" ? "A4 Tax Invoice" : "80mm Receipt"}
            </button>
          ))}
        </div>
        <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button>
      </div>
      {format === "a4" ? <A4 d={data} /> : <Thermal d={data} />}
    </div>
  );
}

function A4({ d }: { d: InvoiceData }) {
  const { sale: s, store } = d;
  const customerName = s.customer?.name ?? s.customer_name ?? "Walk-in Customer";
  return (
    <div className="mx-auto max-w-[210mm] bg-white p-8 text-[12px] leading-snug text-slate-900 shadow print:max-w-none print:p-0 print:shadow-none">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className="text-2xl font-bold">{store.store_name}</h1>
          <p className="max-w-sm text-slate-700">{store.store_address}</p>
          <p className="text-slate-700">Ph: {store.store_phone} · {store.store_email}</p>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold tracking-wide">TAX INVOICE</div>
          <div><b>GSTIN:</b> {store.gstin}</div>
          <div><b>D.L. No:</b> {store.drug_license_no}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-b border-slate-300 py-3">
        <div>
          <div className="text-[11px] uppercase text-slate-500">Billed to</div>
          <div className="font-semibold">{customerName}</div>
          {(s.customer?.phone ?? s.customer_phone) && <div>Mobile: {s.customer?.phone ?? s.customer_phone}</div>}
          {s.customer?.address && <div>{s.customer.address}</div>}
          {s.customer?.gstin && <div>GSTIN: {s.customer.gstin}</div>}
          {s.doctor && <div className="mt-1">Prescribed by: <b>{s.doctor.name}</b> {s.doctor.registration_no && `(Reg. ${s.doctor.registration_no})`}</div>}
          {s.prescription_no && <div>Rx No: {s.prescription_no}</div>}
        </div>
        <div className="text-right">
          <div><span className="text-slate-500">Invoice No:</span> <b>{s.invoice_no}</b></div>
          <div><span className="text-slate-500">Date:</span> {dateTime(s.created_at)}</div>
          <div><span className="text-slate-500">Billed by:</span> {s.user?.name}</div>
          <div><span className="text-slate-500">Payment:</span> <span className="uppercase">{s.payment_status}</span></div>
        </div>
      </div>

      <table className="mt-3 w-full border-collapse text-[11px]">
        <thead>
          <tr className="border-y border-slate-900 bg-slate-100 text-left">
            {["#", "Product", "HSN", "Batch", "Exp", "Qty", "MRP", "Rate", "Disc", "GST%", "Taxable", "Amount"].map((h) => (
              <th key={h} className={`px-1.5 py-1.5 ${["Qty", "MRP", "Rate", "Disc", "GST%", "Taxable", "Amount"].includes(h) ? "text-right" : ""}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.items?.map((i, n) => (
            <tr key={i.id} className="border-b border-slate-200 align-top">
              <td className="px-1.5 py-1">{n + 1}</td>
              <td className="px-1.5 py-1">
                <div className="font-medium">{i.product_name} {i.product?.schedule && i.product.schedule !== "OTC" && <span className="text-[10px] font-semibold">[{i.product.schedule}]</span>}</div>
                <div className="text-[10px] text-slate-500">{i.product?.generic_name}{i.product?.manufacturer && ` · ${i.product.manufacturer.name}`}</div>
              </td>
              <td className="px-1.5 py-1">{i.hsn_code}</td>
              <td className="px-1.5 py-1">{i.batch_no}</td>
              <td className="px-1.5 py-1">{expiry(i.expiry_date)}</td>
              <td className="px-1.5 py-1 text-right">{i.quantity}{i.returned_quantity > 0 && <div className="text-[10px] text-rose-600">ret {i.returned_quantity}</div>}</td>
              <td className="px-1.5 py-1 text-right">{i.mrp.toFixed(2)}</td>
              <td className="px-1.5 py-1 text-right">{i.unit_price.toFixed(2)}</td>
              <td className="px-1.5 py-1 text-right">{i.discount_amount > 0 ? i.discount_amount.toFixed(2) : "-"}</td>
              <td className="px-1.5 py-1 text-right">{i.gst_rate}</td>
              <td className="px-1.5 py-1 text-right">{i.taxable_amount.toFixed(2)}</td>
              <td className="px-1.5 py-1 text-right font-medium">{i.line_total.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 grid grid-cols-2 gap-6">
        <div>
          <table className="w-full border-collapse text-[11px]">
            <thead><tr className="border-y border-slate-400 bg-slate-50 text-right"><th className="px-1.5 py-1 text-left">GST %</th><th className="px-1.5">Taxable</th><th className="px-1.5">CGST</th><th className="px-1.5">SGST</th><th className="px-1.5">Total tax</th></tr></thead>
            <tbody>
              {d.gst_summary.map((g) => (
                <tr key={g.rate} className="border-b border-slate-200 text-right">
                  <td className="px-1.5 py-1 text-left">{g.rate}%</td><td className="px-1.5">{g.taxable.toFixed(2)}</td><td className="px-1.5">{g.cgst.toFixed(2)}</td><td className="px-1.5">{g.sgst.toFixed(2)}</td><td className="px-1.5">{g.tax.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3"><span className="text-slate-500">Amount in words:</span> <b>{d.amount_in_words}</b></p>
          {s.payments && s.payments.length > 0 && (
            <p className="mt-2"><span className="text-slate-500">Paid via:</span> {s.payments.map((p) => `${p.method.toUpperCase()} ${money(p.amount)}${p.reference ? ` (${p.reference})` : ""}`).join(", ")}</p>
          )}
        </div>
        <div className="space-y-1">
          <TR l="Gross amount" v={s.gross_amount} />
          {s.discount_total > 0 && <TR l="Discount" v={-s.discount_total} />}
          <TR l="Taxable value" v={s.taxable_amount} />
          <TR l="CGST" v={s.cgst_total} />
          <TR l="SGST" v={s.sgst_total} />
          <TR l="Round off" v={s.round_off} />
          <div className="flex justify-between border-y-2 border-slate-900 py-1.5 text-base font-bold"><span>Grand Total</span><span>{money(s.grand_total)}</span></div>
          <TR l="Paid" v={s.paid_amount} />
          {s.change_amount > 0 && <TR l="Change returned" v={s.change_amount} />}
          {s.due_amount > 0 && <TR l="Balance due" v={s.due_amount} bold />}
          {s.returns && s.returns.length > 0 && <TR l="Refunded (returns)" v={-s.returns.reduce((a, r) => a + Number(r.refund_amount), 0)} />}
        </div>
      </div>

      <div className="mt-10 flex items-end justify-between border-t border-slate-300 pt-3 text-[11px] text-slate-600">
        <p className="max-w-md">{store.invoice_footer}<br />Schedule H/H1 drugs are sold against a valid prescription only. This is a computer generated invoice.</p>
        <div className="text-center"><div className="mb-1 h-10" /><div className="border-t border-slate-500 px-6 pt-1">Pharmacist signature</div></div>
      </div>
    </div>
  );
}

function TR({ l, v, bold }: { l: string; v: number; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? "font-bold" : ""}`}><span className="text-slate-600">{l}</span><span>{money(v)}</span></div>;
}

function Thermal({ d }: { d: InvoiceData }) {
  const { sale: s, store } = d;
  const line = <div className="my-1 border-t border-dashed border-black" />;
  return (
    <div className="mx-auto w-[80mm] bg-white p-3 font-mono text-[11px] leading-tight text-black shadow print:w-[72mm] print:p-0 print:shadow-none">
      <style>{`@media print { @page { size: 80mm auto; margin: 3mm; } }`}</style>
      <div className="text-center">
        <div className="text-sm font-bold">{store.store_name}</div>
        <div>{store.store_address}</div>
        <div>Ph: {store.store_phone}</div>
        <div>GSTIN: {store.gstin}</div>
        <div>DL: {store.drug_license_no}</div>
      </div>
      {line}
      <div className="text-center font-bold">TAX INVOICE</div>
      <div className="flex justify-between"><span>{s.invoice_no}</span><span>{new Date(s.created_at).toLocaleDateString("en-IN")}</span></div>
      <div className="flex justify-between"><span>{s.customer?.name ?? s.customer_name ?? "Walk-in"}</span><span>{new Date(s.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span></div>
      {s.doctor && <div>Dr: {s.doctor.name}</div>}
      {line}
      {s.items?.map((i) => (
        <div key={i.id} className="mb-1">
          <div className="font-bold">{i.product_name}</div>
          <div className="flex justify-between"><span>{i.quantity} x {i.unit_price.toFixed(2)} {i.discount_amount > 0 && `-${i.discount_amount.toFixed(2)}`}</span><span>{i.line_total.toFixed(2)}</span></div>
          <div className="text-[10px]">B:{i.batch_no} E:{expiry(i.expiry_date)} GST {i.gst_rate}%</div>
        </div>
      ))}
      {line}
      <div className="flex justify-between"><span>Items</span><span>{s.items?.reduce((a, i) => a + i.quantity, 0)}</span></div>
      {s.discount_total > 0 && <div className="flex justify-between"><span>You saved</span><span>{s.discount_total.toFixed(2)}</span></div>}
      <div className="flex justify-between"><span>Taxable</span><span>{s.taxable_amount.toFixed(2)}</span></div>
      <div className="flex justify-between"><span>CGST + SGST</span><span>{s.cgst_total.toFixed(2)} + {s.sgst_total.toFixed(2)}</span></div>
      <div className="flex justify-between"><span>Round off</span><span>{s.round_off.toFixed(2)}</span></div>
      <div className="my-1 flex justify-between border-y border-black py-1 text-sm font-bold"><span>TOTAL</span><span>Rs {s.grand_total.toFixed(2)}</span></div>
      {s.payments?.map((p, i) => <div key={i} className="flex justify-between"><span>{p.method.toUpperCase()}</span><span>{Number(p.amount).toFixed(2)}</span></div>)}
      {s.change_amount > 0 && <div className="flex justify-between"><span>Change</span><span>{s.change_amount.toFixed(2)}</span></div>}
      {s.due_amount > 0 && <div className="flex justify-between font-bold"><span>Due</span><span>{s.due_amount.toFixed(2)}</span></div>}
      {line}
      <div className="text-center text-[10px]">{store.invoice_footer}</div>
      <div className="mt-1 text-center">*** Thank you ***</div>
    </div>
  );
}

export default function InvoicePage() {
  return <Suspense fallback={<Spinner className="py-40" />}><InvoiceView /></Suspense>;
}
