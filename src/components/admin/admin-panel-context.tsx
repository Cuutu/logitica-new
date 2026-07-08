"use client";

import { createContext, useContext } from "react";
import type { Rol } from "@/generated/prisma/client";

type AdminPanelContextValue = {
  canWrite: boolean;
  rol: Rol;
};

const AdminPanelContext = createContext<AdminPanelContextValue>({
  canWrite: false,
  rol: "SUPERVISOR",
});

export function AdminPanelProvider({
  canWrite,
  rol,
  children,
}: AdminPanelContextValue & { children: React.ReactNode }) {
  return (
    <AdminPanelContext.Provider value={{ canWrite, rol }}>
      {children}
    </AdminPanelContext.Provider>
  );
}

export function useAdminPanel() {
  return useContext(AdminPanelContext);
}

export function AdminWriteOnly({ children }: { children: React.ReactNode }) {
  const { canWrite } = useAdminPanel();
  if (!canWrite) return null;
  return children;
}
