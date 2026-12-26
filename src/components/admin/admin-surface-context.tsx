"use client";

import { createContext, useCallback, useContext } from "react";
import { adminPath, type AdminMode } from "@/lib/surface";

const AdminSurfaceContext = createContext<AdminMode>("path");

export function AdminSurfaceProvider({
  mode,
  children,
}: {
  mode: AdminMode;
  children: React.ReactNode;
}) {
  return (
    <AdminSurfaceContext.Provider value={mode}>
      {children}
    </AdminSurfaceContext.Provider>
  );
}

export function useAdminMode(): AdminMode {
  return useContext(AdminSurfaceContext);
}

export function useAdminPath(): (subPath?: string) => string {
  const mode = useAdminMode();
  return useCallback(
    (subPath = "/") => adminPath(subPath, mode),
    [mode]
  );
}
