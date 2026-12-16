import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOWNLOAD_WINDOW_MS, isDownloadable } from "@/lib/download-window";
import { isLocalRequest } from "@/lib/local-request";

const h = (init: Record<string, string>) => new Headers(init);

describe("isLocalRequest", () => {
  it("acepta hosts locales con o sin puerto", () => {
    for (const host of ["127.0.0.1", "127.0.0.1:8117", "localhost", "LOCALHOST:4317", "[::1]", "[::1]:4317"]) {
      assert.equal(isLocalRequest(h({ host })), true, host);
    }
  });
  it("rechaza hosts públicos o ausentes", () => {
    for (const host of ["contratos.example.org", "127.0.0.1.example.org", "localhost.example.org:80", "10.0.0.5"]) {
      assert.equal(isLocalRequest(h({ host })), false, host);
    }
    assert.equal(isLocalRequest(new Headers()), false);
  });
  it("rechaza cabeceras de Cloudflare o CDN aunque el host sea local", () => {
    for (const name of ["cf-connecting-ip", "cf-ray", "cdn-loop"]) {
      assert.equal(isLocalRequest(h({ host: "127.0.0.1", [name]: "x" })), false, name);
    }
  });
  it("x-forwarded-for: solo vale si todas las IP son locales", () => {
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "203.0.113.9" })), false);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "127.0.0.1, 203.0.113.9" })), false);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "" })), false);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "127.0.0.1" })), true);
    assert.equal(isLocalRequest(h({ host: "localhost", "x-forwarded-for": "::1" })), true);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1:8117", "x-forwarded-for": "172.18.0.1" })), true);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "172.32.0.1" })), false);
    assert.equal(isLocalRequest(h({ host: "127.0.0.1", "x-forwarded-for": "2001:db8::1" })), false);
    assert.equal(isLocalRequest(h({ host: "localhost", "x-forwarded-for": "::ffff:127.0.0.1" })), true);
  });
});

describe("isDownloadable", () => {
  const created = "2026-12-01T10:00:00.000Z";
  const at = (ms: number) => new Date(Date.parse(created) + ms);
  it("permite la descarga dentro de las 24 horas", () => {
    assert.equal(isDownloadable(created, at(0)), true);
    assert.equal(isDownloadable(created, at(DOWNLOAD_WINDOW_MS)), true);
  });
  it("la niega pasadas las 24 horas", () => {
    assert.equal(isDownloadable(created, at(DOWNLOAD_WINDOW_MS + 1)), false);
  });
  it("la niega sin fecha, con fecha inválida o en el futuro", () => {
    assert.equal(isDownloadable(undefined, at(0)), false);
    assert.equal(isDownloadable(null, at(0)), false);
    assert.equal(isDownloadable("", at(0)), false);
    assert.equal(isDownloadable("no-es-fecha", at(0)), false);
    assert.equal(isDownloadable(created, at(-1000)), false);
  });
});
