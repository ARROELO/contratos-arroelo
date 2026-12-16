import { NextResponse } from "next/server";
import { isDownloadable } from "@/lib/download-window";
import { readContractPdf, listContracts } from "@/lib/store";

const ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function pdfName(apellido: string, nombre: string): string {
  const slug = `${apellido}-${nombre}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `contrato-arroelo-${slug || "firmado"}.pdf`;
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!ID_RE.test(id)) {
    return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
  }
  const contracts = await listContracts();
  const meta = contracts.find((item) => item.id === id);
  if (!meta || !isDownloadable(meta.createdAt, new Date())) {
    return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
  }
  const pdf = await readContractPdf(id);
  if (!pdf) {
    return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
  }
  const filename = pdfName(meta.apellido, meta.nombre);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
