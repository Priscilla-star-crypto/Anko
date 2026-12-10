"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  WifiOff,
} from "lucide-react";
import { auth, authFetch, logOut, signInWithGoogle } from "@/lib/firebase";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { ThemeToggle } from "@/components/ThemeToggle";
import siteIcon from "@/public/pwa-192x192.png";

export default function LoginView() {
  const router = useRouter();
  const isOnline = useOnlineStatus();
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (!isOnline) {
      setErrorMsg("Sem conexão com a internet no momento.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithGoogle();
      const response = await authFetch("/api/auth/session", {
        method: "POST",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          data?.error || "Não foi possível entrar agora. Tente novamente."
        );
      }
      router.push("/");
    } catch (err) {
      const code =
        typeof err === "object" && err && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user") {
        setErrorMsg("Login cancelado.");
      } else if (code === "auth/popup-blocked") {
        setErrorMsg("Libere os pop-ups do navegador para entrar.");
      } else if (code === "auth/network-request-failed") {
        setErrorMsg("Falha de conexão ao tentar entrar.");
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Não foi possível entrar agora. Tente novamente."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      await logOut();
      setStatusMsg("Você saiu da conta.");
    } catch {
      setErrorMsg("Não foi possível sair agora.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--theme-bg)] text-[var(--theme-ink)] antialiased">
      <header className="border-b-2 border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 text-base font-bold tracking-tight whitespace-nowrap text-[var(--theme-ink)]"
          >
            <Image
              src={siteIcon}
              alt="Logo Anco"
              width={34}
              height={34}
              referrerPolicy="no-referrer"
              className="h-8.5 w-8.5 shrink-0 rounded-lg border-2 border-[var(--theme-border)] shadow-[2px_2px_0px_var(--theme-shadow)]"
            />
            <span className="truncate">Anco</span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2 text-xs font-bold whitespace-nowrap text-[var(--theme-ink)] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[var(--theme-surface-alt)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Voltar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md rounded-2xl border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 shadow-[5px_5px_0px_var(--theme-shadow)] sm:p-8"
        >
          {!authReady ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF4F81]" />
              <p className="mt-3 text-sm font-medium text-[var(--theme-muted)]">
                Carregando...
              </p>
            </div>
          ) : currentUser ? (
            <div>
              <div className="inline-flex items-center gap-2 rounded-md border border-[#1B1340] bg-[#2FD58F] px-2.5 py-1 text-xs font-bold text-[#1B1340]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Conectado</span>
              </div>

              <h1 className="mt-3 text-xl font-bold text-[var(--theme-ink)]">
                {currentUser.displayName || "Estudante"}
              </h1>
              <p className="mt-1 text-sm break-all text-[var(--theme-muted)]">
                {currentUser.email}
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border-2 border-[var(--theme-border)] bg-[#FF4F81]/20 px-3 py-2.5 text-xs font-semibold text-[var(--theme-ink)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4F81]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {statusMsg && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2 rounded-lg border-2 border-[var(--theme-border)] bg-[#2FD58F]/30 px-3 py-2.5 text-xs font-semibold text-[var(--theme-ink)]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2FD58F]" />
                  <span>{statusMsg}</span>
                </div>
              )}

              <div className="mt-6 space-y-3">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#1B1340] bg-[#FF4F81] px-4 py-2.5 text-sm font-bold text-[#1B1340] shadow-[3px_3px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FF3A73] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
                >
                  <span>Abrir flashcards</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-2.5 text-sm font-bold text-[var(--theme-ink)] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[var(--theme-surface-alt)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4 shrink-0" />
                  )}
                  <span>Sair da conta</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--theme-ink)]">
                Entrar
              </h1>
              <p className="mt-1.5 text-sm text-[var(--theme-muted)]">
                Salve seus cartões e progresso na sua conta.
              </p>

              {!isOnline && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2 rounded-lg border-2 border-[#1B1340] bg-[#FFD23F] px-3 py-2.5 text-xs font-semibold text-[#1B1340]"
                >
                  <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Você está sem internet no momento.</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border-2 border-[var(--theme-border)] bg-[#FF4F81]/20 px-3 py-2.5 text-xs font-semibold text-[var(--theme-ink)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4F81]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {statusMsg && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2 rounded-lg border-2 border-[var(--theme-border)] bg-[#2FD58F]/30 px-3 py-2.5 text-xs font-semibold text-[var(--theme-ink)]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2FD58F]" />
                  <span>{statusMsg}</span>
                </div>
              )}

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={submitting || !isOnline}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#1B1340] bg-[#FF4F81] px-4 py-2.5 text-sm font-bold text-[#1B1340] shadow-[3px_3px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FF3A73] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Entrando...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 shrink-0" />
                      <span>Entrar com Google</span>
                    </>
                  )}
                </button>

                <Link
                  href="/"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-2.5 text-sm font-bold text-[var(--theme-ink)] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[var(--theme-surface-alt)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border)]"
                >
                  Continuar sem entrar
                </Link>
              </div>
            </div>
          )}
        </motion.section>
      </main>
    </div>
  );
}
