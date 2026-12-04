import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TariffId } from "@/lib/tariffs";

export type StoredContract = {
  id: string;
  createdAt: string;
  fechaFirma: string;
  nombre: string;
  apellido: string;
  dni: string;
  email: string;
  direccion: string;
  codigoPostal: string;
  tarifaId: TariffId;
  tarifaNombre: string;
  precioMasIva: number;
  precioIvaIncluido: number;
  aceptaCondiciones: true;
  firmaDibujada: boolean;
  nombreEscrito: string | null;
  noConsienteImagenes: boolean;
};

const DIRECTORY = path.join(process.cwd(), "data", "contratos");
const INDEX = path.join(DIRECTORY, "index.json");

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readIndex(): Promise<StoredContract[]> {
  try {
    const raw = await readFile(INDEX, "utf8");
    const parsed = JSON.parse(raw) as StoredContract[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function contractPdfPath(id: string): string {
  return path.join(DIRECTORY, `${id}.pdf`);
}

export async function saveContract(meta: StoredContract, pdf: Uint8Array): Promise<void> {
  await locked(async () => {
    await mkdir(DIRECTORY, { recursive: true });
    await writeFile(contractPdfPath(meta.id), pdf);
    const list = await readIndex();
    list.unshift(meta);
    const tmp = `${INDEX}.tmp`;
    await writeFile(tmp, JSON.stringify(list, null, 2));
    await rename(tmp, INDEX);
  });
}

export async function listContracts(): Promise<StoredContract[]> {
  return readIndex();
}

export async function readContractPdf(id: string): Promise<Uint8Array | null> {
  try {
    const bytes = await readFile(contractPdfPath(id));
    return new Uint8Array(bytes);
  } catch {
    return null;
  }
}
