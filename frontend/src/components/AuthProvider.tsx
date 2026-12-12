"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, tokenStore } from "@/lib/api";
import type { Role, Settings, User } from "@/lib/types";

interface AuthCtx {
  user: User | null;
  settings: Settings;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
  reloadSettings: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings>({});
  const [loading, setLoading] = useState(true);

  const reloadSettings = useCallback(async () => setSettings(await api.get<Settings>("/settings")), []);

  useEffect(() => {
    if (!tokenStore.get()) { Promise.resolve().then(() => setLoading(false)); return; }
    Promise.all([api.get<User>("/me"), api.get<Settings>("/settings")])
      .then(([u, s]) => { setUser(u); setSettings(s); })
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ token: string; user: User }>("/login", { email, password });
    tokenStore.set(res.token);
    setUser(res.user);
    setSettings(await api.get<Settings>("/settings"));
  };

  const logout = async () => {
    await api.post("/logout").catch(() => {});
    tokenStore.clear();
    setUser(null);
  };

  const can = (...roles: Role[]) => !!user && roles.includes(user.role);

  return <Ctx.Provider value={{ user, settings, loading, login, logout, can, reloadSettings }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
