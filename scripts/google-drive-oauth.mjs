#!/usr/bin/env node
/**
 * Obtiene GOOGLE_REFRESH_TOKEN para subir PDFs a Drive.
 *
 * Uso con el JSON que descarga Google Cloud:
 *   node scripts/google-drive-oauth.mjs secrets/google-oauth-client.json
 *
 * O con variables:
 *   GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... node scripts/google-drive-oauth.mjs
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

const argPath = process.argv[2];
let clientId = process.env.GOOGLE_CLIENT_ID?.trim();
let clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
let sourceLabel = "env";

if (argPath) {
  const resolved = path.resolve(argPath);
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

O:
  GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... node scripts/google-drive-oauth.mjs`);
  process.exit(1);
}

const port = Number(process.env.OAUTH_PORT || 53682);
const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
const scope = encodeURIComponent("https://www.googleapis.com/auth/drive.file");

const authUrl =
  `https://accounts.google.com/o/oauth2/v2/auth` +
  `?client_id=${encodeURIComponent(clientId)}` +
  `&redirect_uri=${encodeURIComponent(redirectUri)}` +
  `&response_type=code` +
  `&scope=${scope}` +
  `&access_type=offline` +
  `&prompt=consent`;

console.log(`\nCliente leído desde: ${sourceLabel}`);
console.log("\n1) En Google Cloud → tu cliente OAuth → URIs de redirección autorizados, añade:");
console.log(`   ${redirectUri}`);
console.log("\n2) Abre esta URL e inicia sesión con coworkingpontevedra@gmail.com:\n");
console.log(authUrl);
console.log("\n3) Esperando el callback en el navegador…\n");

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    if (url.pathname !== "/oauth2callback") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const code = url.searchParams.get("code");
    const err = url.searchParams.get("error");
    if (err || !code) {
      res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<p>Error OAuth: ${err || "sin código"}</p>`);
      server.close();
      process.exit(1);
    }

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
      res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<pre>${JSON.stringify(json, null, 2)}</pre>`);
      console.error(json);
      server.close();
      process.exit(1);
    }

    const envBlock = [
      `GOOGLE_CLIENT_ID=${clientId}`,
      `GOOGLE_CLIENT_SECRET=${clientSecret}`,
      `GOOGLE_REFRESH_TOKEN=${json.refresh_token || ""}`,
      "",
    ].join("\n");

    const secretsDir = path.join(process.cwd(), "secrets");
    mkdirSync(secretsDir, { recursive: true });
    const outPath = path.join(secretsDir, "google-drive.env");
    writeFileSync(outPath, envBlock, { mode: 0o600 });

    // Merge into .env.local without printing secrets again in full if possible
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

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      "<p><strong>Listo.</strong> Tokens guardados en <code>secrets/google-drive.env</code> y <code>.env.local</code>. Ya puedes cerrar esta pestaña.</p>"
    );

    console.log("\nOK. Guardado en:");
    console.log(`  ${outPath}`);
    console.log("  .env.local");
    if (!json.refresh_token) {
      console.log(
        "\nAviso: Google no devolvió refresh_token. Revoca el acceso de la app en la cuenta y vuelve a ejecutar con prompt=consent."
      );
    } else {
      console.log("\nCopia también esas tres variables al env de tu deploy/VPS.");
    }
    console.log("");
    server.close();
    process.exit(0);
  } catch (error) {
    console.error(error);
    res.writeHead(500);
    res.end("Error");
    server.close();
    process.exit(1);
  }
});

server.listen(port, "127.0.0.1");
