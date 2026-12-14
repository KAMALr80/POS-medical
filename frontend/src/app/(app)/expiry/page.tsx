"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Badge, Button, Card, Empty, PageHeader, Pagination, Select, Spinner, Table, cx } from "@/components/ui";
import { daysUntil, expiry, money } from "@/lib/format";
import type { Batch, Paginated } from "@/lib/types";

export default function ExpiryPage() {
  const [filter, setFilter] = useState<"expiring" | "expired">("expiring");
  const [days, setDays] = useState(90);
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi<Paginated<Batch>>("/batches", { filter, days, page });

  const writeOff = async (b: Batch) => {
    if (!confirm(`Write off ${b.quantity} × ${b.product?.name} (batch ${b.batch_no})? This removes it from stock.`)) return;
    try { await api.post(`/batches/${b.id}/adjust`, { type: "expired", quantity: -b.quantity, note: "Expiry write-off / return to supplier" }); toast.success("Written off"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const value = data?.data.reduce((a, b) => a + b.quantity * Number(b.purchase_price ?? 0), 0) ?? 0;

  return (
    <div>
      <PageHeader title="Expiry Manager" subtitle="Track near-expiry and expired batches; return to supplier or write off" />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {(["expiring", "expired"] as const).map((f) => (
              <button key={f} onClick={() => { setFilter(f); setPage(1); }} className={cx("rounded-md px-3 py-1.5 text-sm capitalize", filter === f ? "bg-white font-medium text-teal-700 shadow" : "text-slate-600")}>{f === "expiring" ? "Expiring soon" : "Expired (in stock)"}</button>
            ))}
          </div>
          {filter === "expiring" && (
            <Select className="w-auto" value={days} onChange={(e) => { setDays(Number(e.target.value)); setPage(1); }}>
              {[30, 60, 90, 180].map((d) => <option key={d} value={d}>Within {d} days</option>)}
            </Select>
          )}
          <span className="ml-auto text-sm text-slate-500">Stock value on this page (cost): <b>{money(value)}</b></span>
        </div>
        {loading ? <Spinner /> : !data?.data.length ? <Empty>Nothing here 🎉</Empty> : (
          <Table head={["Medicine", "Batch", "Expiry", "Days", "Qty", "Cost value", "Supplier", "Rack", ""]}>
            {data.data.map((b) => {
              const d = daysUntil(b.expiry_date);
              return (
                <tr key={b.id}>
                  <td><Link href={`/inventory/${b.product_id}`} className="font-medium hover:text-teal-700">{b.product?.name}</Link><div className="text-xs text-slate-500">{b.product?.generic_name}</div></td>
                  <td><Link href={`/inventory/batches/${b.id}`} className="font-mono text-teal-700 hover:underline">{b.batch_no}</Link></td><td>{expiry(b.expiry_date)}</td>
                  <td><Badge tone={d <= 0 ? "red" : d <= 30 ? "red" : "amber"}>{d <= 0 ? `${-d}d ago` : `${d}d`}</Badge></td>
                  <td className="tabular font-medium">{b.quantity}</td>
                  <td className="tabular">{money(b.quantity * Number(b.purchase_price ?? 0))}</td>
                  <td>{b.supplier?.name ?? "—"}</td><td>{b.product?.rack_location}</td>
                  <td><Button size="sm" variant={d <= 0 ? "danger" : "secondary"} onClick={() => writeOff(b)}>Write off</Button></td>
                </tr>
              );
            })}
          </Table>
        )}
        {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
