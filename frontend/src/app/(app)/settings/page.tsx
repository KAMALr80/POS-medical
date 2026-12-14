"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/components/AuthProvider";
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Textarea } from "@/components/ui";
import type { Named, Role, Settings, User } from "@/lib/types";

const storeFields: [string, string][] = [
  ["store_name", "Store name"], ["store_phone", "Phone"], ["store_email", "Email"], ["gstin", "GSTIN"], ["drug_license_no", "Drug licence no(s)"],
  ["upi_id", "UPI ID (for QR payments)"], ["invoice_prefix", "Invoice prefix"], ["purchase_prefix", "Purchase prefix"], ["return_prefix", "Return prefix"], ["expiry_alert_days", "Expiry alert (days)"],
];

export default function SettingsPage() {
  const { settings, reloadSettings } = useAuth();
  const [f, setF] = useState<Settings>(settings);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try { await api.put("/settings", f); await reloadSettings(); toast.success("Settings saved"); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle="Store details printed on invoices, users and master lists" />
      <Card title="Store & invoice" actions={<Button onClick={save} loading={busy}>Save</Button>}>
        <div className="grid gap-3 p-4 md:grid-cols-3">
          {storeFields.map(([k, l]) => <Field key={k} label={l}><Input value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
          <Field label="When a medicine has several batches" hint="Ask = pharmacist confirms the batch printed on the pack">
            <Select value={f.batch_selection ?? "ask"} onChange={(e) => setF({ ...f, batch_selection: e.target.value })}>
              <option value="ask">Ask which batch (recommended)</option>
              <option value="fefo">Auto: earliest expiry first (FEFO)</option>
            </Select>
          </Field>
          <Field label="Short-expiry warning at billing (days)"><Input type="number" min={0} value={f.near_expiry_sale_days ?? "30"} onChange={(e) => setF({ ...f, near_expiry_sale_days: e.target.value })} /></Field>
          <Field label="Address" className="md:col-span-3"><Textarea rows={2} value={f.store_address ?? ""} onChange={(e) => setF({ ...f, store_address: e.target.value })} /></Field>
          <Field label="Invoice footer / terms" className="md:col-span-3"><Textarea rows={2} value={f.invoice_footer ?? ""} onChange={(e) => setF({ ...f, invoice_footer: e.target.value })} /></Field>
        </div>
      </Card>
      <Users />
      <div className="grid gap-4 md:grid-cols-2">
        <SimpleList title="Categories" endpoint="/categories" />
        <SimpleList title="Manufacturers" endpoint="/manufacturers" />
      </div>
    </div>
  );
}

function Users() {
  const { data, reload } = useApi<User[]>("/users");
  const [ed, setEd] = useState<(Partial<User> & { password?: string }) | null>(null);
  const save = async () => {
    if (!ed) return;
    try { if (ed.id) await api.put(`/users/${ed.id}`, ed); else await api.post("/users", ed); toast.success("User saved"); setEd(null); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };
  return (
    <Card title="Users & roles" actions={<Button size="sm" onClick={() => setEd({ role: "cashier", is_active: true })}><Plus className="h-4 w-4" />Add user</Button>}>
      <Table head={["Name", "Email", "Role", "Status", ""]}>
        {data?.map((u) => (
          <tr key={u.id}>
            <td className="font-medium">{u.name}</td><td>{u.email}</td>
            <td><Badge tone={u.role === "admin" ? "purple" : u.role === "pharmacist" ? "teal" : "gray"}>{u.role}</Badge></td>
            <td>{u.is_active ? <Badge tone="green">active</Badge> : <Badge tone="red">disabled</Badge>}</td>
            <td><Button size="sm" variant="ghost" onClick={() => setEd(u)}>Edit</Button></td>
          </tr>
        ))}
      </Table>
      <p className="px-4 pb-3 text-xs text-slate-500">Cashier: billing & customers · Pharmacist: + inventory, purchases, returns, reports · Admin: everything.</p>
      <Modal open={!!ed} onClose={() => setEd(null)} title={ed?.id ? "Edit user" : "Add user"} size="sm"
        footer={<><Button variant="secondary" onClick={() => setEd(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}>
        <div className="space-y-3">
          <Field label="Name"><Input value={ed?.name ?? ""} onChange={(e) => setEd({ ...ed, name: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={ed?.email ?? ""} onChange={(e) => setEd({ ...ed, email: e.target.value })} /></Field>
          <Field label={ed?.id ? "New password (leave blank to keep)" : "Password"}><Input type="password" value={ed?.password ?? ""} onChange={(e) => setEd({ ...ed, password: e.target.value })} /></Field>
          <Field label="Role"><Select value={ed?.role} onChange={(e) => setEd({ ...ed, role: e.target.value as Role })}><option value="cashier">Cashier</option><option value="pharmacist">Pharmacist</option><option value="admin">Admin</option></Select></Field>
          {ed?.id && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!ed.is_active} onChange={(e) => setEd({ ...ed, is_active: e.target.checked })} />Active</label>}
        </div>
      </Modal>
    </Card>
  );
}

function SimpleList({ title, endpoint }: { title: string; endpoint: string }) {
  const { data, reload } = useApi<Named[]>(endpoint, { all: 1 });
  const [name, setName] = useState("");
  const add = async () => {
    try { await api.post(endpoint, { name }); setName(""); reload(); } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <Card title={title}>
      <div className="flex gap-2 border-b border-slate-100 p-3"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${title.toLowerCase().slice(0, -1)}`} onKeyDown={(e) => e.key === "Enter" && name && add()} /><Button onClick={add} disabled={!name}>Add</Button></div>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">{data?.map((c) => <li key={c.id} className="px-4 py-2">{c.name}</li>)}</ul>
    </Card>
  );
}
