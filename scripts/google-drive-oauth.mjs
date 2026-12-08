#!/usr/bin/env node
/**
 * Obtiene GOOGLE_REFRESH_TOKEN para subir PDFs a Drive.
 *
 * 1. En Google Cloud Console (mismo proyecto / cuenta coworking):
 *    - Activa «Google Drive API»
 *    - Credenciales → Crear credenciales → ID de cliente OAuth
 *    - Tipo: «Aplicación de escritorio»
 * 2. Exporta CLIENT_ID y CLIENT_SECRET y ejecuta:
 *    GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... node scripts/google-drive-oauth.mjs
 * 3. Abre la URL, inicia sesión con coworkingpontevedra@gmail.com, autoriza Drive.
 * 4. Pega el código en la terminal.
 * 5. Copia el refresh_token a .env.local
 */
import http from "node:http";
import { URL } from "node:url";

const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
const port = Number(process.env.OAUTH_PORT || 53682);
const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
const scope = encodeURIComponent("https://www.googleapis.com/auth/drive.file");

if (!clientId || !clientSecret) {
  console.error("Falta GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET en el entorno.");
  process.exit(1);
}

const authUrl =
  `https://accounts.google.com/o/oauth2/v2/auth` +
  `?client_id=${encodeURIComponent(clientId)}` +
  `&redirect_uri=${encodeURIComponent(redirectUri)}` +
  `&response_type=code` +
  `&scope=${scope}` +
  `&access_type=offline` +
  `&prompt=consent`;

console.log("\n1) En Google Cloud, añade este redirect URI al cliente OAuth:");
console.log(`   ${redirectUri}`);
console.log("\n2) Abre esta URL con la cuenta coworking:\n");
console.log(authUrl);
console.log("\n3) Esperando el código en el navegador…\n");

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

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<p>Listo. Ya puedes cerrar esta pestaña y mirar la terminal.</p>");

    console.log("\nPega esto en .env.local:\n");
    console.log(`GOOGLE_CLIENT_ID=${clientId}`);
    console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
    console.log(`GOOGLE_REFRESH_TOKEN=${json.refresh_token || "(no vino refresh_token; repite con prompt=consent)"}`);
    if (json.access_token) {
      console.log(`# access token temporal (opcional):\n# GOOGLE_ACCESS_TOKEN=${json.access_token}`);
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
