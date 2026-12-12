"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import type { Named, Product } from "@/lib/types";

const empty: Partial<Product> = { name: "", generic_name: "", barcode: "", sku: "", hsn_code: "3004", dosage_form: "Tablet", strength: "", pack_size: "", unit: "Strip", gst_rate: 12, schedule: "OTC", requires_prescription: false, rack_location: "", reorder_level: 10, is_active: true };

export function ProductForm({ open, product, onClose, onSaved }: { open: boolean; product?: Product | null; onClose: () => void; onSaved: (p: Product) => void }) {
  // Mounted only while open (see callers), so initial state comes straight from props.
  const [f, setF] = useState<Partial<Product>>(product ? { ...product } : empty);
  const [busy, setBusy] = useState(false);
  const { data: cats } = useApi<Named[]>(open ? "/categories" : null, { all: 1 });
  const { data: mfrs } = useApi<Named[]>(open ? "/manufacturers" : null, { all: 1 });

  const set = <K extends keyof Product>(k: K, v: Product[K] | null) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, category_id: f.category_id || null, manufacturer_id: f.manufacturer_id || null, barcode: f.barcode || null, sku: f.sku || null };
      const p = product ? await api.put<Product>(`/products/${product.id}`, body) : await api.post<Product>("/products", body);
      toast.success(product ? "Product updated" : `Product created${!f.barcode ? " — barcode auto-generated" : ""}`);
      onSaved(p);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={product ? `Edit ${product.name}` : "Add medicine / product"} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy} disabled={!f.name}>Save</Button></>}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Field label="Brand / product name *" className="col-span-2"><Input value={f.name ?? ""} onChange={(e) => set("name", e.target.value)} autoFocus /></Field>
        <Field label="Barcode (EAN)" hint="Scan into this field, or leave blank to auto-generate"><Input value={f.barcode ?? ""} onChange={(e) => set("barcode", e.target.value)} /></Field>
        <Field label="Generic name / salt composition" className="col-span-2"><Input value={f.generic_name ?? ""} onChange={(e) => set("generic_name", e.target.value)} placeholder="e.g. Paracetamol 650mg" /></Field>
        <Field label="SKU / item code"><Input value={f.sku ?? ""} onChange={(e) => set("sku", e.target.value)} /></Field>
        <Field label="Category">
          <Select value={f.category_id ?? ""} onChange={(e) => set("category_id", Number(e.target.value) || null)}>
            <option value="">—</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Manufacturer">
          <Select value={f.manufacturer_id ?? ""} onChange={(e) => set("manufacturer_id", Number(e.target.value) || null)}>
            <option value="">—</option>{mfrs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Dosage form"><Input value={f.dosage_form ?? ""} onChange={(e) => set("dosage_form", e.target.value)} list="forms" /></Field>
        <datalist id="forms">{["Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Ointment", "Cream", "Gel", "Drops", "Powder", "Inhaler", "Device"].map((x) => <option key={x} value={x} />)}</datalist>
        <Field label="Strength"><Input value={f.strength ?? ""} onChange={(e) => set("strength", e.target.value)} placeholder="500 mg" /></Field>
        <Field label="Pack size"><Input value={f.pack_size ?? ""} onChange={(e) => set("pack_size", e.target.value)} placeholder="10 Tablets/Strip" /></Field>
        <Field label="Selling unit"><Input value={f.unit ?? ""} onChange={(e) => set("unit", e.target.value)} list="units" /></Field>
        <datalist id="units">{["Strip", "Bottle", "Tube", "Vial", "Box", "Sachet", "Piece", "Pack", "Unit"].map((x) => <option key={x} value={x} />)}</datalist>
        <Field label="HSN code"><Input value={f.hsn_code ?? ""} onChange={(e) => set("hsn_code", e.target.value)} /></Field>
        <Field label="GST rate">
          <Select value={f.gst_rate} onChange={(e) => set("gst_rate", Number(e.target.value))}>{[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}</Select>
        </Field>
        <Field label="Drug schedule" hint="H / H1 / X need a prescription">
          <Select value={f.schedule} onChange={(e) => set("schedule", e.target.value as Product["schedule"])}>
            <option value="OTC">OTC (over the counter)</option><option value="G">Schedule G</option><option value="H">Schedule H (Rx)</option><option value="H1">Schedule H1 (Rx + register)</option><option value="X">Schedule X (narcotic)</option>
          </Select>
        </Field>
        <Field label="Rack / shelf location"><Input value={f.rack_location ?? ""} onChange={(e) => set("rack_location", e.target.value)} /></Field>
        <Field label="Reorder level"><Input type="number" min={0} value={f.reorder_level ?? 0} onChange={(e) => set("reorder_level", Number(e.target.value))} /></Field>
        <label className="col-span-2 flex items-center gap-4 pt-5 text-sm md:col-span-1">
          <span className="flex items-center gap-2"><input type="checkbox" checked={!!f.requires_prescription} onChange={(e) => set("requires_prescription", e.target.checked)} />Rx required</span>
          <span className="flex items-center gap-2"><input type="checkbox" checked={!!f.is_active} onChange={(e) => set("is_active", e.target.checked)} />Active</span>
        </label>
      </div>
    </Modal>
  );
}
