"use client";

import { ReactNode, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Search } from "lucide-react";
import { api } from "@/lib/api";
import { useApi, useDebounce } from "@/hooks/useApi";
import { Button, Card, Empty, Field, Input, Modal, PageHeader, Pagination, Spinner, Table, Textarea } from "./ui";
import type { Paginated } from "@/lib/types";

export interface MasterField { key: string; label: string; type?: "text" | "email" | "date" | "textarea"; required?: boolean; wide?: boolean }

/** Generic list + create/edit screen for simple master tables. */
export function MasterPage<T extends { id: number }>({ title, subtitle, endpoint, fields, columns, rowActions }: {
  title: string; subtitle?: string; endpoint: string; fields: MasterField[];
  columns: { label: string; render: (r: T) => ReactNode }[];
  rowActions?: (r: T, reload: () => void) => ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const { data, loading, reload } = useApi<Paginated<T>>(endpoint, { search: q, page });
  const [editing, setEditing] = useState<Partial<T> | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      if (editing.id) await api.put(`${endpoint}/${editing.id}`, editing);
      else await api.post(endpoint, editing);
      toast.success("Saved"); setEditing(null); reload();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  const rec = editing as Record<string, unknown> | null;

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />Add</Button>} />
      <Card>
        <div className="border-b border-slate-100 p-3">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>
        {loading ? <Spinner /> : !data?.data.length ? <Empty>No records</Empty> : (
          <Table head={[...columns.map((c) => c.label), ""]}>
            {data.data.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                {columns.map((c) => <td key={c.label}>{c.render(r)}</td>)}
                <td className="whitespace-nowrap text-right">
                  {rowActions?.(r, reload)}
                  <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit` : `Add`}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save} loading={busy}>Save</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          {fields.map((f) => (
            <Field key={f.key} label={f.label + (f.required ? " *" : "")} className={f.wide || f.type === "textarea" ? "col-span-2" : ""}>
              {f.type === "textarea"
                ? <Textarea rows={2} value={String(rec?.[f.key] ?? "")} onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value } as Partial<T>)} />
                : <Input type={f.type ?? "text"} value={String(rec?.[f.key] ?? "")} onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value } as Partial<T>)} />}
            </Field>
          ))}
        </div>
      </Modal>
    </div>
  );
}
