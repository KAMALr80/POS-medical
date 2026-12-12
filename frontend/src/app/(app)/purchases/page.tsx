"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useApi, useDebounce } from "@/hooks/useApi";
import { Button, Card, Empty, Input, PageHeader, Pagination, Spinner, StatusBadge, Table } from "@/components/ui";
import { date, money } from "@/lib/format";
import type { Paginated, Purchase } from "@/lib/types";

export default function PurchasesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const { data, loading } = useApi<Paginated<Purchase>>("/purchases", { search: q, page });
  return (
    <div>
      <PageHeader title="Purchases (Stock in)" subtitle="Supplier invoices — each line creates or tops up a batch"
        actions={<Link href="/purchases/new"><Button><Plus className="h-4 w-4" />New purchase</Button></Link>} />
      <Card>
        <div className="border-b border-slate-100 p-3"><Input placeholder="Search purchase no / supplier invoice no" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="max-w-sm" /></div>
        {loading ? <Spinner /> : !data?.data.length ? <Empty>No purchases</Empty> : (
          <Table head={["Purchase no", "Supplier", "Supplier inv.", "Date", "Items", "Total", "Paid", "Status"]}>
            {data.data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td><Link href={`/purchases/${p.id}`} className="font-medium text-teal-700 hover:underline">{p.purchase_no}</Link></td>
                <td>{p.supplier?.name}</td><td>{p.supplier_invoice_no}</td><td>{date(p.invoice_date)}</td><td>{p.items_count}</td>
                <td className="tabular font-medium">{money(p.grand_total)}</td><td className="tabular">{money(p.paid_amount)}</td><td><StatusBadge status={p.payment_status} /></td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
