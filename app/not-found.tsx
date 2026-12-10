import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--theme-bg)] px-4 text-center text-[var(--theme-ink)]">
      <div className="w-full max-w-md rounded-2xl border-2 border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 shadow-[4px_4px_0px_var(--theme-shadow)]">
        <p className="inline-block rounded-md border border-[#1B1340] bg-[#FFD23F] px-2.5 py-0.5 text-xs font-bold tracking-wider text-[#1B1340] uppercase">
          404
        </p>
        <h1 className="mt-3 text-xl font-bold tracking-tight text-[var(--theme-ink)]">
          Página não encontrada
        </h1>
        <p className="mt-2 text-sm text-[var(--theme-muted)]">
          O endereço acessado não existe neste aplicativo de flashcards.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg border-2 border-[#1B1340] bg-[#FF4F81] px-4 py-2 text-sm font-bold text-[#1B1340] shadow-[2px_2px_0px_var(--theme-shadow)] transition-colors hover:bg-[#FF3A73]"
        >
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
