import { readInvoice } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const invoice = await readInvoice(id);
  if (!invoice) {
    return new Response("No hay factura.", { status: 404 });
  }
  return new Response(new Uint8Array(invoice.body), {
    headers: {
      "Content-Type": invoice.type,
      "Content-Disposition": `inline; filename="${invoice.name.replace(/"/g, "")}"`,
      "Cache-Control": "no-store",
    },
  });
}
