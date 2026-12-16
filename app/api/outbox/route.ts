import { NextResponse } from "next/server";
import { attemptPendingDeliveries } from "@/lib/deliver";
import { isLocalRequest } from "@/lib/local-request";
import { listPendingOutbox, markOutboxDone, readOutboxPdf } from "@/lib/outbox";

function notFound() {
  return new NextResponse(null, { status: 404 });
}

export async function GET(request: Request) {
  if (!isLocalRequest(request.headers)) return notFound();
  const url = new URL(request.url);
  const withPdf = url.searchParams.get("pdf") === "1";
  const items = await listPendingOutbox();

  if (!withPdf) {
    return NextResponse.json(
      { items },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const enriched = await Promise.all(
    items.map(async (item) => {
      if (!item.pdfFile) return { ...item, pdfBase64: null as string | null };
      const bytes = await readOutboxPdf(item.pdfFile);
      return {
        ...item,
        pdfBase64: bytes ? Buffer.from(bytes).toString("base64") : null,
      };
    })
  );
  return NextResponse.json(
    { items: enriched },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (!isLocalRequest(request.headers)) return notFound();
  let body: { action?: string; id?: string; result?: Record<string, unknown> };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON no válido." }, { status: 400 });
  }

  if (body.action === "attempt") {
    const attempts = await attemptPendingDeliveries();
    return NextResponse.json({ attempts });
  }

  if (body.action === "done" && body.id) {
    await markOutboxDone(body.id, body.result);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
}
