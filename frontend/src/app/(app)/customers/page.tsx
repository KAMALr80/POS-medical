"use client";

import { toast } from "sonner";
import { api } from "@/lib/api";
import { MasterPage } from "@/components/MasterPage";
import { Badge, Button } from "@/components/ui";
import { money } from "@/lib/format";
import type { Customer } from "@/lib/types";

export default function CustomersPage() {
  const receive = async (c: Customer, reload: () => void) => {
    const v = prompt(`Receive payment from ${c.name}. Outstanding ${money(c.credit_balance)}. Amount:`, String(c.credit_balance));
    if (!v) return;
    try { await api.post(`/customers/${c.id}/receive-payment`, { amount: Number(v) }); toast.success("Payment received"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };
  return (
    <MasterPage<Customer>
      title="Customers" subtitle="Patients, credit (udhaar) balances and loyalty points" endpoint="/customers"
      fields={[{ key: "name", label: "Name", required: true }, { key: "phone", label: "Mobile" }, { key: "email", label: "Email", type: "email" }, { key: "dob", label: "Date of birth", type: "date" }, { key: "gstin", label: "GSTIN (B2B)" }, { key: "address", label: "Address", type: "textarea" }]}
      columns={[
        { label: "Name", render: (c) => <span className="font-medium">{c.name}</span> },
        { label: "Mobile", render: (c) => c.phone },
        { label: "Loyalty", render: (c) => `${c.loyalty_points} pts` },
        { label: "Credit due", render: (c) => (c.credit_balance > 0 ? <Badge tone="amber">{money(c.credit_balance)}</Badge> : "—") },
      ]}
      rowActions={(c, reload) => c.credit_balance > 0 && <Button size="sm" variant="secondary" onClick={() => receive(c, reload)}>Receive</Button>}
    />
  );
}
