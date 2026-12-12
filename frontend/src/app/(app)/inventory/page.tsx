"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useApi, useDebounce } from "@/hooks/useApi";
import { useBarcodeWedge } from "@/hooks/useBarcodeWedge";
import { ProductForm } from "@/components/inventory/ProductForm";
import { Badge, Button, Card, Empty, Input, PageHeader, Pagination, ScheduleBadge, Select, Spinner, Table, cx } from "@/components/ui";
import { daysUntil, expiry, money, num } from "@/lib/format";
import type { Named, Paginated, Product } from "@/lib/types";

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const params = useSearchParams();
  const [stock, setStock] = useState(params.get("stock") ?? "");
  const [cat, setCat] = useState("");
  const [schedule, setSchedule] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const q = useDebounce(search);
  const { data, loading, reload } = useApi<Paginated<Product>>("/products", { search: q, stock, category_id: cat, schedule, page });
  const { data: cats } = useApi<Named[]>("/categories", { all: 1 });

  useBarcodeWedge((code) => { setSearch(code); setPage(1); }, !formOpen);

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Medicines, stock across batches, nearest expiry and reorder levels"
        actions={<>
          <Link href="/purchases/new"><Button variant="secondary">Stock in (purchase)</Button></Link>
          <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" />Add product</Button>
        </>} />
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3">
          <div className="relative min-w-60 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search name, salt, barcode or SKU — or scan" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select className="w-auto" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
            <option value="">All categories</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select className="w-auto" value={schedule} onChange={(e) => { setSchedule(e.target.value); setPage(1); }}>
            <option value="">All schedules</option>{["OTC", "G", "H", "H1", "X"].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select className="w-auto" value={stock} onChange={(e) => { setStock(e.target.value); setPage(1); }}>
            <option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option>
          </Select>
        </div>
        {loading ? <Spinner /> : !data?.data.length ? <Empty>No products</Empty> : (
          <Table head={["Product", "Category", "Schedule", "Rack", "MRP", "GST", "Stock", "Nearest expiry", ""]}>
            {data.data.map((p) => {
              const s = num(p.total_stock);
              const d = p.nearest_expiry ? daysUntil(p.nearest_expiry) : null;
              return (
                <tr key={p.id} className={cx("hover:bg-slate-50", !p.is_active && "opacity-50")}>
                  <td>
                    <Link href={`/inventory/${p.id}`} className="font-medium text-slate-900 hover:text-teal-700">{p.name}</Link>
                    <div className="text-xs text-slate-500">{p.generic_name} · {p.pack_size}</div>
                    <div className="font-mono text-[11px] text-slate-400">{p.barcode}</div>
                  </td>
                  <td className="text-slate-600">{p.category?.name}<div className="text-xs text-slate-400">{p.manufacturer?.name}</div></td>
                  <td><ScheduleBadge schedule={p.schedule} /></td>
                  <td>{p.rack_location}</td>
                  <td className="tabular">{p.current_mrp ? money(p.current_mrp) : "—"}</td>
                  <td>{p.gst_rate}%</td>
                  <td>
                    <Badge tone={s === 0 ? "red" : s <= p.reorder_level ? "amber" : "green"}>{s} {p.unit}</Badge>
                    {num(p.expired_stock) > 0 && <div className="mt-0.5 text-[11px] text-rose-600">{num(p.expired_stock)} expired</div>}
                  </td>
                  <td>{p.nearest_expiry ? <span className={cx(d! <= 30 ? "text-rose-600" : d! <= 90 ? "text-amber-600" : "text-slate-600")}>{expiry(p.nearest_expiry)} <span className="text-xs">({d}d)</span></span> : "—"}</td>
                  <td><Link href={`/inventory/${p.id}`} className="text-xs font-medium text-teal-700 hover:underline">Batches</Link></td>
                </tr>
              );
            })}
          </Table>
        )}
        {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
      </Card>
      {formOpen && <ProductForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => { setFormOpen(false); reload(); }} />}
    </div>
  );
}
