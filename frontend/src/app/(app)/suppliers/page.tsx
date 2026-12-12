"use client";

import { MasterPage } from "@/components/MasterPage";
import { money } from "@/lib/format";
import type { Supplier } from "@/lib/types";

export default function SuppliersPage() {
  return (
    <MasterPage<Supplier>
      title="Suppliers" subtitle="Distributors / wholesalers with GSTIN and drug licence" endpoint="/suppliers"
      fields={[{ key: "name", label: "Name", required: true, wide: true }, { key: "contact_person", label: "Contact person" }, { key: "phone", label: "Phone" }, { key: "email", label: "Email", type: "email" }, { key: "gstin", label: "GSTIN" }, { key: "drug_license_no", label: "Drug licence no", wide: true }, { key: "address", label: "Address", type: "textarea" }]}
      columns={[
        { label: "Name", render: (s) => <span className="font-medium">{s.name}</span> },
        { label: "Contact", render: (s) => <>{s.contact_person}<div className="text-xs text-slate-400">{s.phone}</div></> },
        { label: "GSTIN", render: (s) => <span className="font-mono text-xs">{s.gstin}</span> },
        { label: "DL no", render: (s) => s.drug_license_no },
        { label: "Payable", render: (s) => money(s.outstanding) },
      ]}
    />
  );
}
