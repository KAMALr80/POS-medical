"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Pill } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button, Field, Input } from "@/components/ui";

const demo = [
  { role: "Admin", email: "admin@medipos.test" },
  { role: "Pharmacist", email: "pharmacist@medipos.test" },
  { role: "Cashier", email: "cashier@medipos.test" },
];

export default function LoginPage() {
  const { login, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("admin@medipos.test");
  const [password, setPassword] = useState("password");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) router.replace("/pos"); }, [user, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await login(email, password); router.replace("/pos"); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white"><Pill className="h-6 w-6" /></div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">MediPOS</h1>
            <p className="text-xs text-slate-500">Pharmacy point of sale</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
          <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <Button type="submit" loading={busy} className="w-full" size="lg">Sign in</Button>
        </form>
        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs font-medium text-slate-500">Demo accounts (password: <code>password</code>)</p>
          <div className="flex gap-2">
            {demo.map((d) => (
              <button key={d.email} type="button" onClick={() => { setEmail(d.email); setPassword("password"); }}
                className={`flex-1 rounded-lg border px-2 py-1.5 text-xs ${email === d.email ? "border-teal-500 bg-teal-50 text-teal-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                {d.role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
