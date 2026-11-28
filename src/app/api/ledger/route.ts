import { connection } from "next/server";
import { LedgerError, applyAction, getLedger } from "@/lib/store";

export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  await connection();
  try {
    return json(await getLedger());
  } catch (error) {
    const message = error instanceof LedgerError ? error.message : "No se han podido leer los datos.";
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo no es JSON." }, 400);
  }
  const record = body && typeof body === "object" ? (body as { action?: unknown; payload?: unknown }) : null;
  if (!record || typeof record.action !== "string") {
    return json({ error: "Falta la acción." }, 400);
  }
  try {
    return json(await applyAction(record.action, record.payload));
  } catch (error) {
    const message = error instanceof LedgerError ? error.message : "No se ha podido guardar.";
    return json({ error: message }, 400);
  }
}
