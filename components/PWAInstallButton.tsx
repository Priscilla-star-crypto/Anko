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
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border-2 border-[#1B1340] bg-[#FF4F81] px-3.5 py-2 text-xs font-bold text-[#1B1340] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FF3A73] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)] sm:text-sm"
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
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-bold text-[var(--theme-ink)] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FFD23F]/40 dark:hover:bg-[#FFD23F]/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#FF4F81]" />
        <span>{isIOS ? "Instalar no iPhone" : "Instalar como app"}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080514]/65 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-md rounded-xl border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 text-[var(--theme-ink)] shadow-[5px_5px_0px_var(--theme-shadow)]"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 id="pwa-install-title" className="text-base font-bold text-[var(--theme-ink)]">
                {isIOS ? "Instalar no iPhone / iPad" : "Como instalar este app"}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-transparent text-[var(--theme-ink)] hover:border-[var(--theme-border)] hover:bg-[var(--theme-surface-alt)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2.5 text-sm text-[var(--theme-muted)]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#1B1340] bg-[#FF4F81] text-xs font-bold text-[#1B1340]">
                    1
                  </span>
                  <span className="flex items-start gap-1.5">
                    <Share className="mt-0.5 h-4 w-4 shrink-0 text-[var(--theme-ink)]" />
                    <span>
                      Abra o link do app no <strong className="text-[var(--theme-ink)]">Safari</strong> (fora da prévia do editor) e toque em{" "}
                      <strong className="text-[var(--theme-ink)]">Compartilhar</strong>.
                    </span>
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#1B1340] bg-[#FF4F81] text-xs font-bold text-[#1B1340]">
                    2
                  </span>
                  <span>
                    Role para baixo e toque em <strong className="text-[var(--theme-ink)]">Adicionar à Tela de Início</strong> para abrir como aplicativo e estudar offline.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-[var(--theme-muted)]">
                <p className="text-xs text-[var(--theme-muted)]">
                  Abra o link do app diretamente em uma aba do navegador (fora da prévia) para liberar a instalação:
                </p>
                <div className="rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface-alt)] p-3">
                  <p className="flex items-center gap-1.5 font-bold text-[var(--theme-ink)]">
                    <Smartphone className="h-4 w-4 text-[#FF4F81]" />
                    <span>Android (Chrome ou Edge)</span>
                  </p>
                  <p className="mt-1 text-xs">
                    Toque no menu <strong className="text-[var(--theme-ink)]">⋮</strong> (canto superior direito) e escolha{" "}
                    <strong className="text-[var(--theme-ink)]">Instalar aplicativo</strong> ou{" "}
                    <strong className="text-[var(--theme-ink)]">Adicionar à tela inicial</strong>.
                  </p>
                </div>
                <div className="rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface-alt)] p-3">
                  <p className="flex items-center gap-1.5 font-bold text-[var(--theme-ink)]">
                    <Monitor className="h-4 w-4 text-[#FF4F81]" />
                    <span>Computador (Chrome ou Edge)</span>
                  </p>
                  <p className="mt-1 text-xs">
                    Clique no ícone de <strong className="text-[var(--theme-ink)]">Instalar</strong> na barra de endereços (à direita da URL) ou no botão{" "}
                    <strong className="text-[var(--theme-ink)]">Instalar app (offline)</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 min-h-[42px] w-full rounded-lg border-2 border-[#1B1340] bg-[#FF4F81] py-2 text-sm font-bold text-[#1B1340] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FF3A73]"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
