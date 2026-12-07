import { NextResponse } from "next/server";
import { formatFirmaStamp } from "@/lib/contract";
import { attemptPendingDeliveries, deliverySummaryFor } from "@/lib/deliver";
import { pngFromDataUrl, renderContractPdf } from "@/lib/pdf";
import { enqueueContractDelivery } from "@/lib/outbox";
import { listContracts, saveContract, type StoredContract } from "@/lib/store";
import { ivaIncluido, tariffById } from "@/lib/tariffs";
import { toReadyContract, type ContractFields } from "@/lib/validate";

const ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type SignBody = ContractFields & {
  acepta?: boolean;
  firmaPng?: string | null;
  nombreEscrito?: string | null;
  noConsienteImagenes?: boolean;
};

export async function GET() {
  const contracts = await listContracts();
  return NextResponse.json(
    { contracts },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  let body: SignBody;
  try {
    body = (await request.json()) as SignBody;
  } catch {
    return NextResponse.json({ error: "No se ha podido leer el formulario." }, { status: 400 });
  }

  const ready = toReadyContract({
    nombre: String(body.nombre ?? ""),
    apellido: String(body.apellido ?? ""),
    dni: String(body.dni ?? ""),
    direccion: String(body.direccion ?? ""),
    codigoPostal: String(body.codigoPostal ?? ""),
    email: String(body.email ?? ""),
    precio: String(body.precio ?? ""),
    tarifaId: String(body.tarifaId ?? ""),
  });
  if (!ready) {
    return NextResponse.json(
      { error: "Revisa los datos. Faltan campos o alguno no es válido." },
      { status: 400 }
    );
  }
  if (body.acepta !== true) {
    return NextResponse.json(
      { error: "Hay que marcar la casilla de aceptación antes de firmar." },
      { status: 400 }
    );
  }

  const nombreEscrito = body.nombreEscrito?.trim() || null;
  if (nombreEscrito && nombreEscrito.length < 2) {
    return NextResponse.json({ error: "El nombre de la firma es demasiado corto." }, { status: 400 });
  }
  if (nombreEscrito && nombreEscrito.length > 120) {
    return NextResponse.json({ error: "El nombre de la firma es demasiado largo." }, { status: 400 });
  }

  let firmaPng: Uint8Array | null = null;
  if (body.firmaPng) {
    try {
      firmaPng = pngFromDataUrl(body.firmaPng);
    } catch (error) {
      const message = error instanceof Error ? error.message : "La firma dibujada no es válida.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }
  if (!firmaPng && !nombreEscrito) {
    return NextResponse.json(
      { error: "Dibuja la firma, escribe tu nombre, o haz las dos cosas." },
      { status: 400 }
    );
  }

  const tarifa = tariffById(ready.tarifaId);
  if (!tarifa) {
    return NextResponse.json({ error: "La tarifa no es válida." }, { status: 400 });
  }

  const now = new Date();
  const fechaFirma = formatFirmaStamp(now);
  const id = crypto.randomUUID();
  if (!ID_RE.test(id)) {
    return NextResponse.json({ error: "No se ha podido crear el contrato." }, { status: 500 });
  }

  const record = {
    fecha: fechaFirma,
    nombreEscrito,
    firmaDibujada: Boolean(firmaPng),
    noConsienteImagenes: body.noConsienteImagenes === true,
  };

  let pdf: Uint8Array;
  try {
    pdf = await renderContractPdf({ party: ready, record, firmaPng });
  } catch {
    return NextResponse.json(
      { error: "No se ha podido generar el PDF. Revisa que el texto no incluya símbolos raros." },
      { status: 500 }
    );
  }

  const meta: StoredContract = {
    id,
    createdAt: now.toISOString(),
    fechaFirma,
    nombre: ready.nombre,
    apellido: ready.apellido,
    dni: ready.dni,
    email: ready.email,
    direccion: ready.direccion,
    codigoPostal: ready.codigoPostal,
    tarifaId: ready.tarifaId,
    tarifaNombre: tarifa.nombre,
    precioMasIva: ready.precioMasIva,
    precioIvaIncluido: ivaIncluido(ready.precioMasIva),
    aceptaCondiciones: true,
    firmaDibujada: Boolean(firmaPng),
    nombreEscrito,
    noConsienteImagenes: record.noConsienteImagenes,
  };

  await saveContract(meta, pdf);
  await enqueueContractDelivery(meta, pdf);
  const delivery = await attemptPendingDeliveries();
  const summary = await deliverySummaryFor(meta);

  return NextResponse.json({
    contract: meta,
    downloadUrl: `/api/contratos/${id}`,
    delivery: {
      ...summary,
      attempts: delivery.filter((item) => item.id.startsWith(id)),
    },
  });
}
