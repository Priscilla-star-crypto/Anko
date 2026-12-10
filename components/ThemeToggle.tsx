"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type ThemeMode = "light" | "dark";

const STORAGE_KEY_THEME = "flashcards_theme";
const themeListeners = new Set<() => void>();

function getPreferredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage errors
  }
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", mode === "dark" ? "#1B1340" : "#FF4F81");
  }
}

function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_THEME) {
      applyThemeToDocument(getPreferredTheme());
      callback();
    }
  };

  const mediaQuery =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const onMediaChange = () => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
      if (saved === "dark" || saved === "light") return;
    } catch {
      // ignore
    }
    applyThemeToDocument(getPreferredTheme());
    callback();
  };

  window.addEventListener("storage", onStorage);
  mediaQuery?.addEventListener?.("change", onMediaChange);

  return () => {
    themeListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
    mediaQuery?.removeEventListener?.("change", onMediaChange);
  };
}

function getThemeSnapshot(): ThemeMode {
  return getPreferredTheme();
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

export function ThemeToggle() {
  const mode = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    applyThemeToDocument(mode);
  }, [mode]);

  const handleToggle = () => {
    const next: ThemeMode = mode === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch {
      // ignore storage errors
    }
    applyThemeToDocument(next);
    themeListeners.forEach((listener) => listener());
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Alternar entre modo claro e escuro"
      title="Alternar entre modo claro e escuro"
      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-bold text-[var(--theme-ink)] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FFD23F] hover:text-[#1B1340] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
    >
      <Moon className="h-3.5 w-3.5 shrink-0 text-[#FF4F81] dark:hidden" />
      <Sun className="hidden h-3.5 w-3.5 shrink-0 text-[#FFD23F] dark:block" />
      <span className="dark:hidden">Escuro</span>
      <span className="hidden dark:inline">Claro</span>
    </button>
  );
}
