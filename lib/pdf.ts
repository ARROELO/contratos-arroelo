import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import {
  buildContract,
  type ContractBlock,
  type ContractParty,
  type SignatureRecord,
} from "@/lib/contract";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 54;
const MARGIN_TOP = 48;
const MARGIN_BOTTOM = 56;
const MAX_W = PAGE_W - MARGIN_X * 2;

const INK = rgb(0.102, 0.094, 0.078);
const MUTED = rgb(0.38, 0.33, 0.29);
const RULE = rgb(0.659, 0.518, 0.353);

type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont };
type Cursor = { page: PDFPage; y: number };

let fontBytes: Promise<{ regular: Buffer; bold: Buffer; italic: Buffer }> | null = null;

function loadFonts() {
  fontBytes ??= Promise.all([
    readFile(path.join(process.cwd(), "fonts/NotoSerif-Regular.ttf")),
    readFile(path.join(process.cwd(), "fonts/NotoSerif-Bold.ttf")),
    readFile(path.join(process.cwd(), "fonts/NotoSerif-Italic.ttf")),
  ]).then(([regular, bold, italic]) => ({ regular, bold, italic }));
  return fontBytes;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(trial, size) <= width) {
      current = trial;
      continue;
    }
    if (current) lines.push(current);
    if (font.widthOfTextAtSize(word, size) <= width) {
      current = word;
      continue;
    }
    let chunk = "";
    for (const char of word) {
      const next = chunk + char;
      if (font.widthOfTextAtSize(next, size) <= width) chunk = next;
      else {
        if (chunk) lines.push(chunk);
        chunk = char;
      }
    }
    current = chunk;
  }
  if (current) lines.push(current);
  return lines;
}

function newPage(pdf: PDFDocument): Cursor {
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  return { page, y: PAGE_H - MARGIN_TOP };
}

function ensure(pdf: PDFDocument, cursor: Cursor, height: number): Cursor {
  if (cursor.y - height >= MARGIN_BOTTOM) return cursor;
  return newPage(pdf);
}

function drawLines(
  pdf: PDFDocument,
  cursor: Cursor,
  lines: string[],
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
  x: number,
  lineHeight: number
): Cursor {
  let current = cursor;
  for (const line of lines) {
    current = ensure(pdf, current, lineHeight);
    current.page.drawText(line, { x, y: current.y - size, size, font, color });
    current = { page: current.page, y: current.y - lineHeight };
  }
  return current;
}

function drawBlock(pdf: PDFDocument, cursor: Cursor, fonts: Fonts, block: ContractBlock): Cursor {
  if (block.kind === "signatures") return cursor;

  if (block.kind === "title") {
    const size = 16;
    const lines = wrap(block.text, fonts.bold, size, MAX_W);
    let current = ensure(pdf, cursor, lines.length * 20 + 14);
    current = drawLines(pdf, current, lines, fonts.bold, size, INK, MARGIN_X, 20);
    current.page.drawLine({
      start: { x: MARGIN_X, y: current.y },
      end: { x: PAGE_W - MARGIN_X, y: current.y },
      thickness: 1,
      color: RULE,
    });
    return { page: current.page, y: current.y - 16 };
  }

  if (block.kind === "heading") {
    const size = 13;
    const lines = wrap(block.text, fonts.bold, size, MAX_W);
    let current = ensure(pdf, cursor, lines.length * 17 + 14);
    current = { page: current.page, y: current.y - 8 };
    current = drawLines(pdf, current, lines, fonts.bold, size, INK, MARGIN_X, 17);
    return { page: current.page, y: current.y - 6 };
  }

  if (block.kind === "subheading") {
    const size = 11;
    const lines = wrap(block.text, fonts.bold, size, MAX_W);
    let current = ensure(pdf, cursor, lines.length * 15 + 8);
    current = { page: current.page, y: current.y - 4 };
    current = drawLines(pdf, current, lines, fonts.bold, size, INK, MARGIN_X, 15);
    return { page: current.page, y: current.y - 3 };
  }

  if (block.kind === "field") {
    const size = 10.5;
    const label = `${block.label}: `;
    const labelWidth = fonts.bold.widthOfTextAtSize(label, size);
    const lines = wrap(block.value, fonts.regular, size, MAX_W - labelWidth);
    let current = ensure(pdf, cursor, Math.max(lines.length, 1) * 14 + 2);
    current.page.drawText(label, {
      x: MARGIN_X,
      y: current.y - size,
      size,
      font: fonts.bold,
      color: INK,
    });
    if (lines[0]) {
      current.page.drawText(lines[0], {
        x: MARGIN_X + labelWidth,
        y: current.y - size,
        size,
        font: fonts.regular,
        color: block.filled ? INK : MUTED,
      });
    }
    current = { page: current.page, y: current.y - 14 };
    if (lines.length > 1) {
      current = drawLines(pdf, current, lines.slice(1), fonts.regular, size, INK, MARGIN_X + 12, 14);
    }
    return current;
  }

  if (block.kind === "check") {
    const mark = block.checked ? "[X]" : "[ ]";
    const size = 10.5;
    const lines = wrap(`${mark} ${block.label}`, fonts.regular, size, MAX_W);
    let current = ensure(pdf, cursor, lines.length * 14 + 4);
    current = drawLines(pdf, current, lines, fonts.regular, size, INK, MARGIN_X, 14);
    return { page: current.page, y: current.y - 4 };
  }

  const size = 10.5;
  const bullet = block.kind === "bullet";
  const x = bullet ? MARGIN_X + 14 : MARGIN_X;
  const width = bullet ? MAX_W - 14 : MAX_W;
  const lines = wrap(block.text, fonts.regular, size, width);
  let current = ensure(pdf, cursor, lines.length * 14 + 4);
  if (bullet) {
    current.page.drawText("•", {
      x: MARGIN_X,
      y: current.y - size,
      size,
      font: fonts.regular,
      color: INK,
    });
  }
  current = drawLines(pdf, current, lines, fonts.regular, size, INK, x, 14);
  return { page: current.page, y: current.y - 4 };
}

function drawSignatures(
  pdf: PDFDocument,
  cursor: Cursor,
  fonts: Fonts,
  party: ContractParty,
  record: SignatureRecord,
  image: PDFImage | null
): Cursor {
  const blockHeight = 150;
  let current = ensure(pdf, cursor, blockHeight);
  current = { page: current.page, y: current.y - 8 };
  const colW = MAX_W / 2 - 10;
  const rightX = MARGIN_X + MAX_W / 2 + 10;
  const size = 10;
  const coworker = `${party.nombre} ${party.apellido}`.trim();

  current.page.drawText("Persona firmante", {
    x: MARGIN_X,
    y: current.y - size,
    size,
    font: fonts.bold,
    color: INK,
  });
  current.page.drawText("Espacio Arroelo", {
    x: rightX,
    y: current.y - size,
    size,
    font: fonts.bold,
    color: INK,
  });
  current = { page: current.page, y: current.y - 16 };

  current.page.drawText(coworker, {
    x: MARGIN_X,
    y: current.y - size,
    size,
    font: fonts.regular,
    color: INK,
  });
  current.page.drawText("África Rodríguez García", {
    x: rightX,
    y: current.y - size,
    size,
    font: fonts.regular,
    color: INK,
  });
  current = { page: current.page, y: current.y - 18 };

  if (image) {
    const maxW = 190;
    const maxH = 68;
    const scale = Math.min(maxW / image.width, maxH / image.height, 1);
    const w = image.width * scale;
    const h = image.height * scale;
    current.page.drawImage(image, {
      x: MARGIN_X,
      y: current.y - h,
      width: w,
      height: h,
    });
    current = { page: current.page, y: current.y - h - 4 };
  }

  if (record.nombreEscrito) {
    const lines = wrap(record.nombreEscrito, fonts.italic, 13, colW);
    current = drawLines(pdf, current, lines, fonts.italic, 13, INK, MARGIN_X, 16);
  }

  if (!image && !record.nombreEscrito) {
    current.page.drawText("Sin firma capturada", {
      x: MARGIN_X,
      y: current.y - 11,
      size: 10,
      font: fonts.italic,
      color: MUTED,
    });
    current = { page: current.page, y: current.y - 16 };
  }

  current = { page: current.page, y: current.y - 6 };
  const dateLines = wrap(`Fecha: ${record.fecha}`, fonts.regular, 10, MAX_W);
  current = drawLines(pdf, current, dateLines, fonts.regular, 10, INK, MARGIN_X, 13);
  return { page: current.page, y: current.y - 8 };
}

function addFooters(pdf: PDFDocument, font: PDFFont) {
  const pages = pdf.getPages();
  pages.forEach((page, index) => {
    page.drawText("Espacio Arroelo Coworking SL · CIF B 94079670", {
      x: MARGIN_X,
      y: 28,
      size: 8,
      font,
      color: MUTED,
    });
    const label = `${index + 1} / ${pages.length}`;
    const width = font.widthOfTextAtSize(label, 8);
    page.drawText(label, {
      x: PAGE_W - MARGIN_X - width,
      y: 28,
      size: 8,
      font,
      color: MUTED,
    });
  });
}

export function pngFromDataUrl(dataUrl: string): Uint8Array {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error("La firma dibujada tiene que ser una imagen PNG.");
  }
  const bytes = Buffer.from(match[1].replace(/\s/g, ""), "base64");
  if (bytes.length < 80 || bytes.length > 1_500_000) {
    throw new Error("La firma dibujada no se ha podido leer.");
  }
  return new Uint8Array(bytes);
}

export async function renderContractPdf(options: {
  party: ContractParty;
  record: SignatureRecord;
  firmaPng: Uint8Array | null;
}): Promise<Uint8Array> {
  const { regular, bold, italic } = await loadFonts();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle("Contrato de prestación de servicios de coworking · Espacio Arroelo");
  pdf.setAuthor("Espacio Arroelo Coworking SL");
  pdf.setSubject(`${options.party.nombre} ${options.party.apellido} · ${options.record.fecha}`);
  pdf.setCreationDate(new Date());
  const fonts: Fonts = {
    regular: await pdf.embedFont(regular, { subset: true }),
    bold: await pdf.embedFont(bold, { subset: true }),
    italic: await pdf.embedFont(italic, { subset: true }),
  };
  const image = options.firmaPng ? await pdf.embedPng(options.firmaPng) : null;
  const blocks = buildContract(options.party, {
    record: options.record,
    aceptaMarcada: true,
  });

  let cursor = newPage(pdf);
  for (const block of blocks) {
    if (block.kind === "signatures") {
      cursor = drawSignatures(pdf, cursor, fonts, options.party, options.record, image);
      continue;
    }
    cursor = drawBlock(pdf, cursor, fonts, block);
  }

  addFooters(pdf, fonts.regular);
  return pdf.save();
}
