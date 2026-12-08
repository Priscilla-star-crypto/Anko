"use client";

import React, { useState } from "react";
import { Download, Monitor, Share, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "@/hooks/usePWAInstall";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-sm"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Instalar app (offline)</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <span>{isIOS ? "Instalar no iPhone" : "Instalar como app"}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-2">
              <h3
                id="pwa-install-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                {isIOS ? "Instalar no iPhone / iPad" : "Como instalar este app"}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <Share className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>
                    1. Abra o link do app no <strong>Safari</strong> (fora da prévia do editor) e toque em{" "}
                    <strong>Compartilhar</strong>.
                  </span>
                </li>
                <li>
                  2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong> para abrir como aplicativo e estudar offline.
                </li>
              </ol>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Abra o link do app diretamente em uma aba do navegador (fora da prévia) para liberar a instalação:
                </p>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Android (Chrome ou Edge)</span>
                  </p>
                  <p className="mt-1 text-xs">
                    Toque no menu <strong>⋮</strong> (canto superior direito) e escolha{" "}
                    <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <Monitor className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Computador (Chrome ou Edge)</span>
                  </p>
                  <p className="mt-1 text-xs">
                    Clique no ícone de <strong>Instalar</strong> na barra de endereços (à direita da URL) ou no botão{" "}
                    <strong>Instalar app (offline)</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 min-h-[40px] w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
