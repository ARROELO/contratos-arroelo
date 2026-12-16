/**
 * Decide si una petición viene del propio servidor (curl en el VPS, scripts/watch-outbox.mjs)
 * y no de internet a través de Cloudflare o un proxy.
 */

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Cabeceras que solo aparecen cuando la petición ha pasado por un proxy o CDN. */
const PROXY_HEADERS = ["cf-connecting-ip", "cf-ray", "cdn-loop"] as const;

function hostWithoutPort(host: string): string {
  const value = host.trim().toLowerCase();
  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    return end === -1 ? value : value.slice(0, end + 1);
  }
  const colon = value.indexOf(":");
  return colon === -1 ? value : value.slice(0, colon);
}

/**
 * Next añade x-forwarded-for con la IP del socket. Dentro de Docker, una llamada desde el
 * servidor llega con la IP del puente (172.x), así que valen las direcciones privadas
 * además de las de loopback. El tráfico público lleva siempre una IP pública o cabeceras de Cloudflare.
 */
function isLocalIp(raw: string): boolean {
  const ip = raw.trim().toLowerCase();
  if (ip === "::1") return true;
  if (/^f[cd][0-9a-f]{2}:/.test(ip) || /^fe[89ab][0-9a-f]:/.test(ip)) return true;
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(v4);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export function isLocalRequest(headers: Headers): boolean {
  const host = headers.get("host");
  if (!host || !LOCAL_HOSTS.has(hostWithoutPort(host))) return false;

  for (const name of PROXY_HEADERS) {
    if (headers.has(name)) return false;
  }

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor !== null) {
    const ips = forwardedFor.split(",").map((part) => part.trim());
    if (ips.some((ip) => ip === "" || !isLocalIp(ip))) return false;
  }
  return true;
}
