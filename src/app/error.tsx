"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-lg py-10">
      <h1 className="font-serif text-4xl">Algo no ha salido bien</h1>
      <p className="mt-3 text-sm text-muted-foreground">Puedes reintentar. Los datos siguen en este ordenador.</p>
      <button type="button" onClick={reset} className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm text-primary-foreground">
        Reintentar
      </button>
    </div>
  );
}
