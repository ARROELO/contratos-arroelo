import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StoredContract } from "@/lib/store";

export type OutboxKind = "drive" | "email-pdf" | "email-pago-draft";

export type OutboxItem = {
  id: string;
  contractId: string;
  kind: OutboxKind;
  createdAt: string;
  status: "pending" | "done" | "error";
  error?: string;
  /** Relative path under data/outbox for the PDF bytes (drive / email-pdf). */
  pdfFile?: string;
  filename: string;
  meta: StoredContract;
  result?: Record<string, unknown>;
};

const ROOT = path.join(process.cwd(), "data", "outbox");
const PENDING = path.join(ROOT, "pending");
const DONE = path.join(ROOT, "done");

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function ensureDirs() {
  await mkdir(PENDING, { recursive: true });
  await mkdir(DONE, { recursive: true });
}

function itemPath(dir: string, id: string) {
  return path.join(dir, `${id}.json`);
}

export function outboxPdfPath(filename: string): string {
  return path.join(ROOT, "files", filename);
}

export async function enqueueContractDelivery(
  meta: StoredContract,
  pdf: Uint8Array
): Promise<OutboxItem[]> {
  return locked(async () => {
    await ensureDirs();
    await mkdir(path.join(ROOT, "files"), { recursive: true });

    const stamp = meta.createdAt.slice(0, 10);
    const safeName = `${stamp}_${meta.apellido}_${meta.nombre}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .replace(/_+/g, "_");
    const pdfName = `${safeName}_${meta.id.slice(0, 8)}.pdf`;
    await writeFile(outboxPdfPath(pdfName), pdf);

    const base = {
      contractId: meta.id,
      createdAt: new Date().toISOString(),
      status: "pending" as const,
      filename: pdfName,
      pdfFile: pdfName,
      meta,
    };

    const items: OutboxItem[] = [
      { ...base, id: `${meta.id}-drive`, kind: "drive" },
      { ...base, id: `${meta.id}-email-pdf`, kind: "email-pdf" },
      { ...base, id: `${meta.id}-email-pago`, kind: "email-pago-draft", pdfFile: undefined },
    ];

    for (const item of items) {
      const tmp = `${itemPath(PENDING, item.id)}.tmp`;
      await writeFile(tmp, JSON.stringify(item, null, 2));
      await rename(tmp, itemPath(PENDING, item.id));
    }
    return items;
  });
}

export async function listPendingOutbox(): Promise<OutboxItem[]> {
  await ensureDirs();
  const names = await readdir(PENDING);
  const items: OutboxItem[] = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    try {
      const raw = await readFile(path.join(PENDING, name), "utf8");
      items.push(JSON.parse(raw) as OutboxItem);
    } catch {
      /* skip broken */
    }
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function markOutboxDone(
  id: string,
  result?: Record<string, unknown>
): Promise<void> {
  await locked(async () => {
    await ensureDirs();
    const from = itemPath(PENDING, id);
    const raw = await readFile(from, "utf8");
    const item = JSON.parse(raw) as OutboxItem;
    item.status = "done";
    item.result = result;
    const to = itemPath(DONE, id);
    await writeFile(to, JSON.stringify(item, null, 2));
    await unlink(from);
  });
}

export async function markOutboxError(id: string, error: string): Promise<void> {
  await locked(async () => {
    await ensureDirs();
    const from = itemPath(PENDING, id);
    const raw = await readFile(from, "utf8");
    const item = JSON.parse(raw) as OutboxItem;
    item.status = "error";
    item.error = error;
    await writeFile(from, JSON.stringify(item, null, 2));
  });
}

export async function readOutboxPdf(filename: string): Promise<Uint8Array | null> {
  try {
    const bytes = await readFile(outboxPdfPath(filename));
    return new Uint8Array(bytes);
  } catch {
    return null;
  }
}
