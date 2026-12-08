"use client";

import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg sm:left-4 sm:right-auto sm:mx-0"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Modo offline — você pode estudar seus cartões salvos normalmente.</span>
    </div>
  );
}
