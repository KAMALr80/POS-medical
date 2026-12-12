"use client";

import { MasterPage } from "@/components/MasterPage";
import type { Doctor } from "@/lib/types";

export default function DoctorsPage() {
  return (
    <MasterPage<Doctor>
      title="Doctors" subtitle="Prescribing doctors — linked to Schedule H/H1 sales" endpoint="/doctors"
      fields={[{ key: "name", label: "Name", required: true, wide: true }, { key: "registration_no", label: "Registration no" }, { key: "specialization", label: "Specialization" }, { key: "phone", label: "Phone" }, { key: "clinic", label: "Clinic / hospital" }]}
      columns={[
        { label: "Name", render: (d) => <span className="font-medium">{d.name}</span> },
        { label: "Reg. no", render: (d) => d.registration_no },
        { label: "Specialization", render: (d) => d.specialization },
        { label: "Clinic", render: (d) => d.clinic },
        { label: "Phone", render: (d) => d.phone },
      ]}
    />
  );
}
