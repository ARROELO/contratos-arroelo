import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  BANK_ACCOUNT,
  MANUAL_WIKI_URL,
  buildContract,
  contractPlainText,
  type ContractParty,
} from "@/lib/contract";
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

  it("las cuatro tarifas antiguas no cambian", () => {
    const antiguas = TARIFFS.slice(0, 4).map((t) => [t.id, t.precioMasIva, t.precioIvaIncluido]);
    assert.deepEqual(antiguas, [
      ["jornada-completa", 200, undefined],
      ["sala-exclusiva", 400, undefined],
      ["media-manana", 110, undefined],
      ["media-tarde", 100, undefined],
    ]);
  });

  it("la tarifa exclusiva Leroy cuesta 100 € con IVA incluido", () => {
    const leroy = TARIFFS[TARIFFS.length - 1];
    assert.equal(leroy.id, "exclusiva-leroy");
    assert.equal(leroy.nombre, "Tarifa exclusiva Leroy");
    assert.equal(leroy.resumen, "Tres días a la semana.");
    assert.equal(leroy.precioMasIva, 82.64);
    assert.equal(leroy.precioIvaIncluido, 100);
    assert.equal(ivaIncluido(82.64), 100);
    assert.equal(formatPrecioClausula(82.64), "82,64 euros + IVA (100 euros IVA incluido)");
  });

  it("toReadyContract acepta la tarifa Leroy", () => {
    const ready = toReadyContract({ ...PARTY, precio: "82.64", tarifaId: "exclusiva-leroy" });
    assert.ok(ready);
    assert.equal(ready.precioMasIva, 82.64);
  });
});

describe("texto del contrato", () => {
  it("usa lenguaje de persona firmante y cuenta bancaria sin precio en la cláusula", () => {
    const text = textOf("sala-exclusiva", 400);
    assert.match(text, /Contrato de prestación de servicios de coworking/);
    assert.match(text, /persona firmante \(en adelante, la coworker\)/);
    assert.equal(text.includes("Datos de los contratantes"), false);
    assert.equal(text.includes("Coworker 1"), false);
    assert.equal(text.includes("Anexo 1"), false);
    assert.match(text, new RegExp(MANUAL_WIKI_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(text, new RegExp(BANK_ACCOUNT.iban.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(text, /B 94079670/);
    assert.match(text, /África Rodríguez García/);
    assert.match(text, /trabajo compartido/);
    assert.equal(text.includes("derecho al uso de las Salas"), false);
    assert.equal(text.includes("Vestíbulo de Entrada"), false);
    assert.equal(text.includes("5 horas de uso semanal gratuito"), false);
    assert.equal(text.includes("ADSL"), false);
    assert.match(text, /Internet/);
    assert.equal(text.includes("Coworking Visa"), false);
    assert.equal(text.includes("Actualización de tarifas"), false);
    assert.equal(text.includes("depósito 10 euros"), false);
    assert.equal(text.includes("perfectas condiciones"), false);
    assert.equal(text.includes("400 euros"), false);
    assert.equal(text.includes("484 euros"), false);
    assert.match(text, /Quinta\. Servicios incluidos/);
    assert.match(text, /15 hojas/);
    assert.match(text, /los coworkers que utilizan/);
    assert.match(text, /cada coworker del coworking/);
    assert.equal(text.includes("los usuarios que utilizan"), false);
  });

  it("adapta la cláusula de servicios en jornada completa", () => {
    const text = textOf("jornada-completa", 200);
    assert.match(text, /JORNADA COMPLETA/);
    assert.match(text, /tres estantes/);
    assert.match(text, /Uso de Salas de reunión/);
    assert.match(text, /30 hojas/);
    assert.equal(text.includes("10 horas de uso semanal gratuito"), false);
    assert.equal(text.includes("5 horas de uso semanal gratuito"), false);
    assert.equal(text.includes("15 hojas"), false);
    assert.equal(text.includes("200 euros"), false);
    assert.equal(text.includes("Anexo 1"), false);
  });

  it("identifica a la persona firmante con sus datos", () => {
    const text = textOf("media-tarde", 100);
    assert.match(text, /Ana Prueba/);
    assert.match(text, /12345678Z/);
    assert.match(text, /36002/);
    assert.match(text, /ana\.prueba@example\.com/);
    assert.match(text, /Número de cuenta: Abanca/);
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
  it("genera un PDF de cada tarifa con la wiki y sin anexo largo", async () => {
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
      assert.ok(doc.getPageCount() >= 1, tariff.id);
      assert.ok(doc.getPageCount() <= 6, `demasiado largo: ${tariff.id} → ${doc.getPageCount()}`);
    }
  });
});
