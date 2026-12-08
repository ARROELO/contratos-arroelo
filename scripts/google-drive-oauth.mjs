#!/usr/bin/env node
/**
 * Obtiene GOOGLE_REFRESH_TOKEN para subir PDFs a Drive.
 *
 * 1) Generar URL:
 *    node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json
 *
 * 2) Con el code de la barra de direcciones (tras autorizar):
 *    node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json --code='CODIGO'
 *    node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json --code-url='http://localhost:53682/oauth2callback?code=...'
 */
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { URL } from "node:url";

function loadClient(jsonPath) {
  const raw = JSON.parse(readFileSync(jsonPath, "utf8"));
  const block = raw.installed || raw.web || raw;
  const clientId = block.client_id;
  const clientSecret = block.client_secret;
  if (!clientId || !clientSecret) {
    throw new Error(`No encuentro client_id/client_secret en ${jsonPath}`);
  }
  return { clientId, clientSecret, jsonPath };
}

function parseArgs(argv) {
  let jsonPath = null;
  let code = null;
  let codeUrl = null;
  let listen = false;
  for (const arg of argv) {
    if (arg === "--listen") listen = true;
    else if (arg.startsWith("--code=")) code = arg.slice("--code=".length);
    else if (arg.startsWith("--code-url=")) codeUrl = arg.slice("--code-url=".length);
    else if (!arg.startsWith("-")) jsonPath = arg;
  }
  if (codeUrl) {
    const u = new URL(codeUrl);
    code = u.searchParams.get("code");
  }
  return { jsonPath, code, listen };
}

async function exchangeCode(clientId, clientSecret, redirectUri, code) {
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(`Token error: ${JSON.stringify(json)}`);
  }
  return json;
}

function saveEnv(clientId, clientSecret, refreshToken) {
  const envBlock = [
    `GOOGLE_CLIENT_ID=${clientId}`,
    `GOOGLE_CLIENT_SECRET=${clientSecret}`,
    `GOOGLE_REFRESH_TOKEN=${refreshToken || ""}`,
    "",
  ].join("\n");

  const secretsDir = path.join(process.cwd(), "secrets");
  mkdirSync(secretsDir, { recursive: true });
  const outPath = path.join(secretsDir, "google-drive.env");
  writeFileSync(outPath, envBlock, { mode: 0o600 });

  const envLocal = path.join(process.cwd(), ".env.local");
  let existing = "";
  if (existsSync(envLocal)) existing = readFileSync(envLocal, "utf8");
  const lines = existing.split("\n").filter((line) => {
    return (
      !line.startsWith("GOOGLE_CLIENT_ID=") &&
      !line.startsWith("GOOGLE_CLIENT_SECRET=") &&
      !line.startsWith("GOOGLE_REFRESH_TOKEN=") &&
      !line.startsWith("GOOGLE_ACCESS_TOKEN=")
    );
  });
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  writeFileSync(envLocal, `${lines.join("\n")}${lines.length ? "\n\n" : ""}${envBlock}`, {
    mode: 0o600,
  });
  return outPath;
}

const { jsonPath, code, listen } = parseArgs(process.argv.slice(2));
let clientId = process.env.GOOGLE_CLIENT_ID?.trim();
let clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
let sourceLabel = "env";

if (jsonPath) {
  const resolved = path.resolve(jsonPath);
  if (!existsSync(resolved)) {
    console.error(`No existe el archivo: ${resolved}`);
    process.exit(1);
  }
  const loaded = loadClient(resolved);
  clientId = loaded.clientId;
  clientSecret = loaded.clientSecret;
  sourceLabel = resolved;
}

if (!clientId || !clientSecret) {
  console.error(`Uso:
  node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json
  node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json --code='PEGAR_CODE'`);
  process.exit(1);
}

const port = Number(process.env.OAUTH_PORT || 53682);
const redirectUri =
  process.env.OAUTH_REDIRECT_URI?.trim() || `http://localhost:${port}/oauth2callback`;

if (code) {
  try {
    const json = await exchangeCode(clientId, clientSecret, redirectUri, code);
    const outPath = saveEnv(clientId, clientSecret, json.refresh_token);
    console.log("\nOK. Guardado en:");
    console.log(`  ${outPath}`);
    console.log("  .env.local");
    if (!json.refresh_token) {
      console.log(
        "\nAviso: no vino refresh_token. Revoca el acceso de la app en la cuenta Google y repite."
      );
      process.exit(1);
    }
    console.log("\nCopia esas tres variables al env de tu deploy/VPS.\n");
    process.exit(0);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const authUrl =
  `https://accounts.google.com/o/oauth2/v2/auth` +
  `?client_id=${encodeURIComponent(clientId)}` +
  `&redirect_uri=${encodeURIComponent(redirectUri)}` +
  `&response_type=code` +
  `&scope=${encodeURIComponent("https://www.googleapis.com/auth/drive.file")}` +
  `&access_type=offline` +
  `&prompt=consent`;

console.log(`\nCliente leído desde: ${sourceLabel}`);
console.log("\n1) En Google Cloud → cliente OAuth → URIs de redirección autorizados, añade:");
console.log(`   ${redirectUri}`);
console.log("\n2) Abre esta URL con la cuenta coworking:\n");
console.log(authUrl);
console.log(`
3) Tras aceptar, el navegador irá a localhost y puede fallar la página.
   Copia TODA la URL de la barra (lleva ?code=...) y pégala aquí en el chat,
   o ejecuta:

   npm run drive:oauth -- --code-url='URL_COMPLETA'
`);

if (!listen) {
  process.exit(0);
}

console.log(`\nModo --listen: esperando callback en ${redirectUri} …\n`);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    if (url.pathname !== "/oauth2callback") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const received = url.searchParams.get("code");
    const err = url.searchParams.get("error");
    if (err || !received) {
      res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<p>Error OAuth: ${err || "sin código"}</p>`);
      server.close();
      process.exit(1);
    }
    const json = await exchangeCode(clientId, clientSecret, redirectUri, received);
    const outPath = saveEnv(clientId, clientSecret, json.refresh_token);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<p><strong>Listo.</strong> Ya puedes cerrar esta pestaña.</p>");
    console.log("\nOK. Guardado en:", outPath, "y .env.local\n");
    server.close();
    process.exit(json.refresh_token ? 0 : 1);
  } catch (error) {
    console.error(error);
    res.writeHead(500);
    res.end("Error");
    server.close();
    process.exit(1);
  }
});
server.listen(port, "127.0.0.1");
