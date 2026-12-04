import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { buildContract, contractPlainText, type ContractParty } from "@/lib/contract";
import { renderContractPdf } from "@/lib/pdf";
import { formatPrecioClausula, ivaIncluido, TARIFFS, type TariffId } from "@/lib/tariffs";
import { isValidDniNieOrCif, toReadyContract } from "@/lib/validate";

const PARTY = {
  nombre: "Ana",
  apellido: "Prueba",
  dni: "12345678Z",
  direccion: "Rúa da Proba 1",
  codigoPostal: "36002",
  email: "ana.prueba@example.com",
};

function party(tarifaId: TariffId, precioMasIva: number): ContractParty {
  return { ...PARTY, tarifaId, precioMasIva };
}

function textOf(tarifaId: TariffId, precioMasIva: number): string {
  return contractPlainText(
    buildContract(party(tarifaId, precioMasIva), {
      record: {
        fecha: "viernes, 4 de diciembre de 2026, 17:40 (hora de Madrid)",
        nombreEscrito: "Ana Prueba",
        firmaDibujada: true,
        noConsienteImagenes: false,
      },
      aceptaMarcada: true,
    })
  );
}

describe("precios de diciembre de 2026", () => {
  it("calcula el IVA incluido al 21 %", () => {
    assert.equal(ivaIncluido(200), 242);
    assert.equal(ivaIncluido(400), 484);
    assert.equal(ivaIncluido(110), 133.1);
    assert.equal(ivaIncluido(100), 121);
    assert.equal(formatPrecioClausula(200), "200 euros + IVA (242 euros IVA incluido)");
    assert.equal(formatPrecioClausula(110), "110 euros + IVA (133,10 euros IVA incluido)");
  });

  it("no arrastra los precios viejos del Word", () => {
    for (const tariff of TARIFFS) {
      const text = textOf(tariff.id, tariff.precioMasIva);
      assert.equal(text.includes("151"), false, tariff.id);
      assert.equal(text.includes("217"), false, tariff.id);
      assert.match(text, /euros \+ IVA/);
      assert.match(text, /euros IVA incluido/);
      assert.match(text, new RegExp(tariff.nombre.replace(/[()]/g, "\\$&")));
    }
  });
});

describe("texto del contrato", () => {
  it("usa el modelo comparte y el banco del espacio", () => {
    const text = textOf("sala-exclusiva", 400);
    assert.match(text, /Contrato de prestación de servicios de coworking/);
    assert.match(text, /Datos de los contratantes/);
    assert.match(text, /Coworker 1/);
    assert.match(text, /Anexo 1\. Manual de uso/);
    assert.match(text, /Abanca ES65 2080 5401 5530 4019 6006/);
    assert.match(text, /B 94079670/);
    assert.match(text, /África Rodríguez García/);
    assert.match(text, /He leído y acepto las condiciones/);
    assert.match(text, /trabajo compartido/);
    assert.match(text, /5 horas de uso semanal gratuito/);
    assert.match(text, /15 hojas/);
    assert.match(text, /Espacio Arroelo Dong/);
    assert.equal(text.includes("JORNADA COMPLETA"), false);
  });

  it("adapta la cláusula de servicios en jornada completa", () => {
    const text = textOf("jornada-completa", 200);
    assert.match(text, /JORNADA COMPLETA/);
    assert.match(text, /tres estantes/);
    assert.match(text, /10 horas de uso semanal gratuito/);
    assert.match(text, /30 hojas/);
    assert.match(text, /242 euros IVA incluido/);
    assert.equal(text.includes("5 horas de uso semanal gratuito"), false);
    assert.equal(text.includes("15 hojas"), false);
    assert.match(text, /Anexo 1\. Manual de uso/);
  });

  it("etiqueta las medias jornadas", () => {
    assert.match(textOf("media-manana", 110), /Media jornada de mañana \(8:00–15:00\)/);
    assert.match(textOf("media-manana", 110), /133,10 euros IVA incluido/);
    assert.match(textOf("media-tarde", 100), /Media jornada de tarde \(15:00–22:00\)/);
    assert.match(textOf("media-tarde", 100), /121 euros IVA incluido/);
  });

  it("deja empresa, ciudad y móvil sin exigirlos", () => {
    const text = textOf("media-tarde", 100);
    assert.match(text, /Empresa: —/);
    assert.match(text, /Ciudad: —/);
    assert.match(text, /Móvil: —/);
    assert.match(text, /Ana/);
    assert.match(text, /36002/);
  });
});

describe("validación", () => {
  it("acepta un DNI con letra correcta y rechaza otro", () => {
    assert.equal(isValidDniNieOrCif("12345678Z"), true);
    assert.equal(isValidDniNieOrCif("12345678A"), false);
    const ready = toReadyContract({
      ...PARTY,
      precio: "200",
      tarifaId: "jornada-completa",
    });
    assert.ok(ready);
  });
});

describe("pdf firmado", () => {
  it("genera un PDF de cada tarifa con la aceptación y sin precios viejos", async () => {
    for (const tariff of TARIFFS) {
      const bytes = await renderContractPdf({
        party: party(tariff.id, tariff.precioMasIva),
        record: {
          fecha: "viernes, 4 de diciembre de 2026, 17:40 (hora de Madrid)",
          nombreEscrito: "Ana Prueba",
          firmaDibujada: false,
          noConsienteImagenes: tariff.id === "sala-exclusiva",
        },
        firmaPng: null,
      });
      assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), "%PDF");
      const doc = await PDFDocument.load(bytes);
      assert.ok(doc.getPageCount() >= 3, tariff.id);

      const dir = mkdtempSync(path.join(tmpdir(), "arroelo-"));
      const file = path.join(dir, "contrato.pdf");
      writeFileSync(file, bytes);
      try {
        const extracted = execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8" });
        assert.match(extracted, /He leído y acepto las condiciones/);
        assert.match(extracted, /África Rodríguez García/);
        assert.match(extracted, /Ana Prueba/);
        assert.match(extracted, /hora de Madrid/);
        assert.match(extracted, /Anexo 1/);
        assert.equal(extracted.includes("151"), false);
        assert.equal(extracted.includes("217"), false);
        if (tariff.id === "jornada-completa") {
          assert.match(extracted, /JORNADA COMPLETA/);
          assert.match(extracted, /242 euros IVA incluido/);
        }
        if (tariff.id === "sala-exclusiva") {
          assert.match(extracted, /\[X\] No consiento/);
          assert.match(extracted, /484 euros IVA incluido/);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});
