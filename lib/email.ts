import { createRequire } from "node:module";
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

/**
 * SMTP opcional. Sin EMAIL_USER/EMAIL_PASS (o sin nodemailer) no envía:
 * la bandeja data/outbox se procesa con la cuenta Gmail coworking.
 */
export async function trySendSmtp(input: {
  to: string;
  from: string;
  subject: string;
  body: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}): Promise<{ sent: boolean; reason?: string }> {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim();
  if (!user || !pass) {
    return { sent: false, reason: "Sin EMAIL_USER / EMAIL_PASS; queda en bandeja de salida local." };
  }

  try {
    const require = createRequire(import.meta.url);
    const nodemailer = require("nodemailer") as {
      createTransport: (opts: Record<string, unknown>) => {
        sendMail: (opts: Record<string, unknown>) => Promise<unknown>;
      };
    };
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST?.trim() || "smtp.gmail.com",
      port: Number(process.env.EMAIL_PORT || 587),
      secure: false,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: input.from,
      to: input.to,
      subject: input.subject,
      text: input.body,
      attachments: input.attachments,
    });
    return { sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error SMTP";
    return { sent: false, reason: message };
  }
}
