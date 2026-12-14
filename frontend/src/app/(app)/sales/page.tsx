"use client";

import Link from "next/link";
import { useState } from "react";
import { Printer, Search } from "lucide-react";
import { useApi, useDebounce } from "@/hooks/useApi";
import { Card, Empty, Input, PageHeader, Pagination, Select, Spinner, StatusBadge, Table } from "@/components/ui";
import { dateTime, money } from "@/lib/format";
import type { Paginated, Sale } from "@/lib/types";

export default function SalesPage() {
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const { data, loading } = useApi<Paginated<Sale>>("/sales", { search: q, from, to, payment_status: status, page });

  return (
    <div>
      <PageHeader title="Sales & Invoices" subtitle="All bills with payment status, reprint and returns" />
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3">
          <div className="relative min-w-60 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Invoice no, customer, mobile or exact batch no" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Input type="date" className="w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <Input type="date" className="w-auto" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
          <Select className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All payments</option><option value="paid">Paid</option><option value="partial">Partial</option><option value="unpaid">Unpaid (credit)</option>
          </Select>
        </div>
        {loading ? <Spinner /> : !data?.data.length ? <Empty>No sales found</Empty> : (
          <Table head={["Invoice", "Date", "Customer", "Items", "Payment", "Total", "Due", "Status", ""]}>
            {data.data.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td><Link href={`/sales/${s.id}`} className="font-medium text-teal-700 hover:underline">{s.invoice_no}</Link></td>
                <td className="whitespace-nowrap text-slate-500">{dateTime(s.created_at)}</td>
                <td>{s.customer?.name ?? s.customer_name ?? "Walk-in"}<div className="text-xs text-slate-400">{s.customer?.phone ?? s.customer_phone}</div></td>
                <td>{s.items_count}</td>
                <td className="text-xs uppercase text-slate-600">{s.payments?.map((p) => p.method).join(" + ") || "credit"}</td>
                <td className="tabular font-medium">{money(s.grand_total)}</td>
                <td className="tabular">{s.due_amount > 0 ? <span className="text-amber-700">{money(s.due_amount)}</span> : "—"}</td>
                <td><div className="flex gap-1"><StatusBadge status={s.payment_status} />{s.status !== "completed" && <StatusBadge status={s.status} />}</div></td>
                <td><a href={`/invoice/${s.id}?format=a4`} target="_blank" className="text-slate-400 hover:text-teal-700" aria-label="Print"><Printer className="h-4 w-4" /></a></td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
