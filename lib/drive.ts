import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/** Carpeta «Contratos firmados online» en Drive del coworking. */
export const DRIVE_CONTRATOS_ROOT_ID = "1j0i7VVySizCYhJ4kAw37Fz9SYv2Y2ZHT";

/** Año 2026 (creada bajo Contratos firmados online). */
export const DRIVE_YEAR_FOLDERS: Record<string, string> = {
  "2026": "1Qck-GXFqbsFXBvmm_cr9h-YFT88Xt9-S",
};

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";

export type DriveUploadResult = {
  id: string;
  name: string;
  webViewLink?: string;
  parents?: string[];
};

function yearFolderId(isoDate: string): string {
  const year = isoDate.slice(0, 4);
  return DRIVE_YEAR_FOLDERS[year] ?? DRIVE_CONTRATOS_ROOT_ID;
}

async function accessTokenFromEnv(): Promise<string | null> {
  const direct = process.env.GOOGLE_ACCESS_TOKEN?.trim();
  if (direct) return direct;

  const refresh = process.env.GOOGLE_REFRESH_TOKEN?.trim();
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!refresh || !clientId || !clientSecret) return null;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refresh,
    grant_type: "refresh_token",
  });
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    throw new Error(`No se ha podido renovar el token de Google (${response.status}).`);
  }
  const json = (await response.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("Google no ha devuelto access_token.");
  return json.access_token;
}

/** Sube el PDF a la carpeta del año en Drive. Sin credenciales, deja un marcador local. */
export async function uploadContractPdfToDrive(input: {
  filename: string;
  pdf: Uint8Array;
  createdAt: string;
}): Promise<{ uploaded: boolean; file?: DriveUploadResult; pendingPath?: string }> {
  const parentId = yearFolderId(input.createdAt);
  const token = await accessTokenFromEnv();

  if (!token) {
    const dir = path.join(process.cwd(), "data", "drive-pending");
    await mkdir(dir, { recursive: true });
    const pendingPath = path.join(dir, input.filename);
    await writeFile(pendingPath, input.pdf);
    const metaPath = `${pendingPath}.json`;
    await writeFile(
      metaPath,
      JSON.stringify(
        {
          filename: input.filename,
          parentId,
          rootFolderId: DRIVE_CONTRATOS_ROOT_ID,
          createdAt: input.createdAt,
          note: "Subir a Drive con la cuenta coworking (MCP o OAuth).",
        },
        null,
        2
      )
    );
    return { uploaded: false, pendingPath };
  }

  const metadata = {
    name: input.filename,
    parents: [parentId],
  };
  const boundary = `arroelo_${Date.now()}`;
  const metaPart = JSON.stringify(metadata);
  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`
  );
  const suffix = Buffer.from(`\r\n--${boundary}--`);
  const body = Buffer.concat([prefix, Buffer.from(input.pdf), suffix]);

  const response = await fetch(`${UPLOAD_URL}&fields=id,name,webViewLink,parents`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Drive rechazó la subida (${response.status}): ${text.slice(0, 300)}`);
  }
  const file = (await response.json()) as DriveUploadResult;
  return { uploaded: true, file };
}

export function driveFolderForDate(isoDate: string): { year: string; folderId: string } {
  const year = isoDate.slice(0, 4);
  return { year, folderId: yearFolderId(isoDate) };
}
