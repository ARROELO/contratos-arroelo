import nodemailer from "nodemailer";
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

function smtpConfigured(): { user: string; pass: string } | null {
  const user = process.env.EMAIL_USER?.trim() || process.env.GMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim() || process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) return null;
  return { user, pass };
}

/** Envía por SMTP de Gmail (smtp.gmail.com:587). Hace falta contraseña de aplicación. */
export async function trySendSmtp(input: {
  to: string;
  from: string;
  subject: string;
  body: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}): Promise<{ sent: boolean; reason?: string; messageId?: string }> {
  const auth = smtpConfigured();
  if (!auth) {
    return {
      sent: false,
      reason:
        "Falta EMAIL_USER y EMAIL_PASS (o GMAIL_USER y GMAIL_APP_PASSWORD) en el entorno.",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST?.trim() || "smtp.gmail.com",
      port: Number(process.env.EMAIL_PORT || 587),
      secure: false,
      auth: {
        user: auth.user,
        pass: auth.pass,
      },
    });

    const preferredFrom = process.env.EMAIL_FROM?.trim() || input.from;
    const fromAddress = preferredFrom.includes("@")
      ? `"Espacio Arroelo" <${preferredFrom}>`
      : `"Espacio Arroelo" <${auth.user}>`;

    const info = await transporter.sendMail({
      from: fromAddress,
      replyTo: preferredFrom.includes("@") ? preferredFrom : auth.user,
      to: input.to,
      subject: input.subject,
      text: input.body,
      attachments: input.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content,
        contentType: file.contentType,
      })),
    });

    return { sent: true, messageId: info.messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error SMTP";
    return { sent: false, reason: message };
  }
}

export function isSmtpConfigured(): boolean {
  return smtpConfigured() != null;
}
