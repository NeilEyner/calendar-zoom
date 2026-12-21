"use client";

import type { ReactNode } from "react";
import useSWR from "swr";
import { BottomBar } from "./BottomBar";
import type { WorkspaceSettingsDto } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));

export function AdminShell({ children }: { children: ReactNode }) {
  const { data } = useSWR<{ workspace?: { settings?: WorkspaceSettingsDto } }>(
    "/api/settings",
    fetcher,
    { revalidateOnFocus: false }
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto w-full max-w-[720px] pb-20">{children}</main>
      <BottomBar order={data?.workspace?.settings?.bottomBarOrder} />
    </div>
  );
}
