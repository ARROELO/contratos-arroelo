import { paymentDraftEmail, signedContractEmail, trySendSmtp } from "@/lib/email";
import { uploadContractPdfToDrive } from "@/lib/drive";
import {
  listPendingOutbox,
  markOutboxDone,
  markOutboxError,
  readOutboxPdf,
  type OutboxItem,
} from "@/lib/outbox";
import type { StoredContract } from "@/lib/store";

export type DeliveryAttempt = {
  id: string;
  kind: OutboxItem["kind"];
  ok: boolean;
  detail: string;
  payload?: Record<string, unknown>;
};

async function deliverOne(item: OutboxItem): Promise<DeliveryAttempt> {
  try {
    if (item.kind === "drive") {
      const pdf = item.pdfFile ? await readOutboxPdf(item.pdfFile) : null;
      if (!pdf) throw new Error("No está el PDF en la bandeja de salida.");
      const result = await uploadContractPdfToDrive({
        filename: item.filename,
        pdf,
        createdAt: item.meta.createdAt,
      });
      if (result.uploaded && result.file) {
        await markOutboxDone(item.id, { drive: result.file });
        return {
          id: item.id,
          kind: item.kind,
          ok: true,
          detail: `Subido a Drive (${result.file.id}).`,
          payload: { drive: result.file },
        };
      }
      return {
        id: item.id,
        kind: item.kind,
        ok: false,
        detail: `Pendiente de subir a Drive${result.pendingPath ? `: ${result.pendingPath}` : ""}.`,
        payload: { pendingPath: result.pendingPath },
      };
    }

    if (item.kind === "email-pdf") {
      const mail = signedContractEmail(item.meta);
      const pdf = item.pdfFile ? await readOutboxPdf(item.pdfFile) : null;
      if (!pdf) throw new Error("No está el PDF para el correo.");
      const smtp = await trySendSmtp({
        ...mail,
        attachments: [
          {
            filename: item.filename,
            content: Buffer.from(pdf),
            contentType: "application/pdf",
          },
        ],
      });
      if (smtp.sent) {
        await markOutboxDone(item.id, { smtp: true });
        return { id: item.id, kind: item.kind, ok: true, detail: "Correo con PDF enviado." };
      }
      return {
        id: item.id,
        kind: item.kind,
        ok: false,
        detail: smtp.reason ?? "Correo con PDF pendiente.",
        payload: {
          channel: "gmail-mcp",
          action: "send_email",
          to: mail.to,
          from: mail.from,
          subject: mail.subject,
          body: mail.body,
          attachmentFilename: item.filename,
          pdfFile: item.pdfFile,
        },
      };
    }

    const draft = paymentDraftEmail(item.meta);
    const smtp = await trySendSmtp(draft);
    if (smtp.sent) {
      await markOutboxDone(item.id, { smtpDraftAsSent: true });
      return {
        id: item.id,
        kind: item.kind,
        ok: true,
        detail: "Email de ingreso enviado (SMTP).",
      };
    }
    return {
      id: item.id,
      kind: item.kind,
      ok: false,
      detail: smtp.reason ?? "Borrador de ingreso pendiente.",
      payload: {
        channel: "gmail-mcp",
        action: "create_draft",
        to: draft.to,
        from: draft.from,
        subject: draft.subject,
        body: draft.body,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error de entrega";
    await markOutboxError(item.id, message).catch(() => undefined);
    return { id: item.id, kind: item.kind, ok: false, detail: message };
  }
}

export async function attemptPendingDeliveries(): Promise<DeliveryAttempt[]> {
  const pending = await listPendingOutbox();
  const results: DeliveryAttempt[] = [];
  for (const item of pending) {
    results.push(await deliverOne(item));
  }
  return results;
}

export async function deliverySummaryFor(meta: StoredContract): Promise<{
  driveFolderHint: string;
  emailTo: string;
}> {
  const year = meta.createdAt.slice(0, 4);
  return {
    driveFolderHint: `Contratos firmados online / ${year}`,
    emailTo: meta.email,
  };
}
