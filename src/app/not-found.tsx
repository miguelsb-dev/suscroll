import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-lg py-10">
      <h1 className="font-serif text-4xl">Esa página no existe</h1>
      <p className="mt-3 text-sm text-muted-foreground">El resumen sigue teniendo el gasto del mes.</p>
      <Link href="/" className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm text-primary-foreground">
        Volver al resumen
      </Link>
    </div>
  );
}
