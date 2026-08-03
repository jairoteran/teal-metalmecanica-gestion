import { getCurrentUser } from "@/lib/auth";
import { loadMovements } from "@/lib/data";

const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("No autorizado", { status: 401 });

  const movements = await loadMovements();
  const rows = movements.map(movement => ({
    fecha: movement.date,
    tipo: movement.type === "income" ? "ingreso" : "gasto",
    trabajo: movement.jobName,
    cliente: movement.clientName,
    descripcion: movement.description,
    metodo_pago: movement.paymentMethod,
    valor_cents: movement.amountCents,
    estado: movement.status,
    comprobantes: movement.receipts.length,
  }));
  const headers = ["fecha", "tipo", "trabajo", "cliente", "descripcion", "metodo_pago", "valor_cents", "estado", "comprobantes"];
  const csv = "\uFEFF" + [
    headers.join(","),
    ...rows.map(row => headers.map(header => cell(row[header as keyof typeof row])).join(",")),
  ].join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=reporte-teal.csv",
      "Cache-Control": "no-store",
    },
  });
}
