#!/usr/bin/env node
/**
 * Escribe un resumen de la bandeja de salida en data/outbox/signal.json
 * para que un agente pueda procesar Drive + Gmail.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.join(process.cwd(), "data", "outbox");
const PENDING = path.join(ROOT, "pending");
const SIGNAL = path.join(ROOT, "signal.json");

async function snapshot() {
  await mkdir(PENDING, { recursive: true });
  let names = [];
  try {
    names = await readdir(PENDING);
  } catch {
    names = [];
  }
  const items = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    try {
      const raw = await readFile(path.join(PENDING, name), "utf8");
      items.push(JSON.parse(raw));
    } catch {
      /* skip */
    }
  }
  items.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  await writeFile(
    SIGNAL,
    JSON.stringify({ updatedAt: new Date().toISOString(), count: items.length, items }, null, 2)
  );
  return items.length;
}

const once = process.argv.includes("--once");
if (once) {
  const n = await snapshot();
  console.log(`outbox pending: ${n}`);
  process.exit(0);
}

console.log("watching data/outbox/pending …");
for (;;) {
  const n = await snapshot();
  if (n > 0) console.log(`${new Date().toISOString()} pending=${n}`);
  await new Promise((r) => setTimeout(r, 4000));
}
