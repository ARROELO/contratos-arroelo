import { BANK_ACCOUNT } from "@/lib/contract";
import { formatPrecioClausula, tariffById } from "@/lib/tariffs";
import type { StoredContract } from "@/lib/store";

export const FROM_EMAIL = "info@espacioarroelo.es";
export const OFFICE_EMAIL = "info@espacioarroelo.es";

export function contractPdfFilename(meta: StoredContract): string {
  const stamp = meta.createdAt.slice(0, 10);
  return `Contrato_${meta.apellido}_${meta.nombre}_${stamp}.pdf`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
}

export function signedContractEmail(meta: StoredContract): {
  to: string;
  from: string;
  subject: string;
  body: string;
} {
  const nombre = `${meta.nombre} ${meta.apellido}`.trim();
  const tarifa = tariffById(meta.tarifaId)?.nombre ?? meta.tarifaNombre;
  return {
    to: meta.email,
    from: FROM_EMAIL,
    subject: `Tu contrato firmado · Espacio Arroelo`,
    body: [
      `Hola ${nombre},`,
      "",
      "Adjuntamos el PDF de tu contrato de prestación de servicios de coworking con Espacio Arroelo, firmado el " +
        `${meta.fechaFirma}.`,
      "",
      "Para el ingreso mensual, dentro de los cinco primeros días hábiles de cada mes, usa esta cuenta:",
      "",
      `• Titular: ${BANK_ACCOUNT.titular}`,
      `• CIF: ${BANK_ACCOUNT.cif}`,
      `• Número de cuenta: ${BANK_ACCOUNT.iban}`,
      "",
      `Concepto sugerido: ${nombre} — ${tarifa}`,
      "",
      "Se exige factura acreditativa del pago.",
      "",
      "Si tienes cualquier duda, responde a este correo o escríbenos a info@espacioarroelo.es.",
      "",
      "Un saludo,",
      "Espacio Arroelo",
      "Cobián Roffignac 6, Pontevedra",
    ].join("\n"),
  };
}

export function paymentDraftEmail(meta: StoredContract): {
  to: string;
  from: string;
  subject: string;
  body: string;
} {
  const nombre = `${meta.nombre} ${meta.apellido}`.trim();
  const tarifa = tariffById(meta.tarifaId)?.nombre ?? meta.tarifaNombre;
  const precio = formatPrecioClausula(meta.precioMasIva);
  return {
    to: meta.email,
    from: FROM_EMAIL,
    subject: `Datos para el ingreso mensual · Espacio Arroelo`,
    body: [
      `Hola ${nombre},`,
      "",
      "Para abonar tu cuota mensual de coworking, realiza un ingreso en la siguiente cuenta dentro de los cinco primeros días hábiles de cada mes:",
      "",
      `• Titular: ${BANK_ACCOUNT.titular}`,
      `• CIF: ${BANK_ACCOUNT.cif}`,
      `• Número de cuenta: ${BANK_ACCOUNT.iban}`,
      "",
      `Concepto sugerido: ${nombre} — ${tarifa}`,
      `Importe de referencia de tu tarifa: ${precio}.`,
      "",
      "Se exige factura acreditativa del pago.",
      "",
      "Un saludo,",
      "Espacio Arroelo",
      "Cobián Roffignac 6 · info@espacioarroelo.es",
    ].join("\n"),
  };
}

/** Sin SMTP en el proyecto: la bandeja data/outbox se procesa con Gmail coworking. */
export async function trySendSmtp(_input: {
  to: string;
  from: string;
  subject: string;
  body: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}): Promise<{ sent: boolean; reason?: string }> {
  return { sent: false, reason: "Sin SMTP configurado; queda en bandeja de salida local." };
}
