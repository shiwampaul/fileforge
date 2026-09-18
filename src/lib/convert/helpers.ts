import { PDFDocument, StandardFonts, rgb, degrees } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { canvasToBlob } from "./pdfjs";

export const PDF_MIME = "application/pdf";

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "");
}

export function extOf(name: string) {
  const m = /\.([^.]+)$/.exec(name);
  return m?.[1] ? m[1].toLowerCase() : "";
}

/** "1-3, 5, 8-" -> zero-based page indexes, clamped to pageCount. */
export function parseRanges(input: string, pageCount: number): number[] {
  const out: number[] = [];
  for (const chunk of input.split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)?\s*(?:-\s*(\d+)?)?$/.exec(chunk);
    if (!m) continue;
    const hasDash = chunk.includes("-");
    const start = m[1] ? parseInt(m[1], 10) : 1;
    const end = hasDash ? (m[2] ? parseInt(m[2], 10) : pageCount) : start;
    for (let p = Math.max(1, start); p <= Math.min(pageCount, end); p++) out.push(p - 1);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

const WIN_ANSI_FALLBACK: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2026": "...",
  "\u00a0": " ",
  "\u2022": "-",
  "\u2192": "->",
};

export function sanitizeForPdf(text: string) {
  return text
    .replace(/[\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u00a0\u2022\u2192]/g, (c) => WIN_ANSI_FALLBACK[c] ?? " ")
    .replace(/[^\x09\x0a\x0d\x20-\xff]/g, "");
}

export interface TextPdfOptions {
  fontSize?: number;
  title?: string;
  monospace?: boolean;
}

/** Lay out plain text (already split into lines) into a paginated A4 PDF. */
export async function textLinesToPdf(lines: string[], options: TextPdfOptions = {}): Promise<Blob> {
  const { fontSize = 11, monospace = false } = options;
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(monospace ? StandardFonts.Courier : StandardFonts.Helvetica);
  const bold = await pdf.embedFont(monospace ? StandardFonts.CourierBold : StandardFonts.HelveticaBold);
  const width = 595.28;
  const height = 841.89;
  const margin = 56;
  const lineHeight = fontSize * 1.45;
  const maxWidth = width - margin * 2;

  let page = pdf.addPage([width, height]);
  let y = height - margin;

  const newPage = () => {
    page = pdf.addPage([width, height]);
    y = height - margin;
  };

  const draw = (text: string, useBold = false) => {
    const activeFont = useBold ? bold : font;
    if (y < margin + lineHeight) newPage();
    page.drawText(text, { x: margin, y: y - fontSize, size: fontSize, font: activeFont, color: rgb(0.1, 0.1, 0.12) });
    y -= lineHeight;
  };

  const wrap = (text: string, useBold: boolean) => {
    const activeFont = useBold ? bold : font;
    const words = sanitizeForPdf(text).split(/\s+/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (activeFont.widthOfTextAtSize(candidate, fontSize) > maxWidth && line) {
        draw(line, useBold);
        line = word;
      } else {
        line = candidate;
      }
    }
    draw(line, useBold);
  };

  if (options.title) {
    wrap(options.title, true);
    y -= lineHeight * 0.5;
  }

  if (lines.length === 0) lines = ["(no extractable text found)"];

  for (const raw of lines) {
    if (!raw.trim()) {
      y -= lineHeight * 0.6;
      continue;
    }
    const heading = /^#{1,6}\s/.test(raw);
    wrap(raw.replace(/^#{1,6}\s/, ""), heading);
  }

  const bytes = await pdf.save();
  return new Blob([bytes as unknown as BlobPart], { type: PDF_MIME });
}

async function imageBitmapToPngBytes(file: File): Promise<{ bytes: Uint8Array; kind: "png" }> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvasToBlob(canvas, "image/png");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: "png" };
}

export type PageFit = "fit" | "a4";

/** Combine images into one PDF, one image per page. */
export async function imagesToPdf(files: File[], fit: PageFit = "fit", margin = 0): Promise<Blob> {
  const pdf = await PDFDocument.create();

  for (const file of files) {
    const ext = extOf(file.name);
    let image;
    if (ext === "png" || file.type === "image/png") {
      image = await pdf.embedPng(new Uint8Array(await file.arrayBuffer()));
    } else if (ext === "jpg" || ext === "jpeg" || file.type === "image/jpeg") {
      image = await pdf.embedJpg(new Uint8Array(await file.arrayBuffer()));
    } else {
      const { bytes } = await imageBitmapToPngBytes(file);
      image = await pdf.embedPng(bytes);
    }

    if (fit === "a4") {
      const page = pdf.addPage([595.28, 841.89]);
      const avail = { w: 595.28 - margin * 2, h: 841.89 - margin * 2 };
      const scale = Math.min(avail.w / image.width, avail.h / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      page.drawImage(image, { x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h });
    } else {
      const page = pdf.addPage([image.width + margin * 2, image.height + margin * 2]);
      page.drawImage(image, { x: margin, y: margin, width: image.width, height: image.height });
    }
  }

  const bytes = await pdf.save();
  return new Blob([bytes as unknown as BlobPart], { type: PDF_MIME });
}

/** Text of a .docx, paragraph per line. */
export async function docxToLines(file: File): Promise<string[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xmlFile = zip.file("word/document.xml");
  if (!xmlFile) throw new Error("This does not look like a valid Word (.docx) file.");
  const xml = await xmlFile.async("string");
  return xml
    .split(/<\/w:p>/)
    .map((para) =>
      para
        .replace(/<w:tab[^>]*\/>/g, "\t")
        .replace(/<w:br[^>]*\/>/g, "\n")
        .replace(/<(?!w:t[ >])[^>]+>/g, "")
        .replace(/<w:t[^>]*>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim(),
    )
    .slice(0, -1);
}

/** Slide texts of a .pptx. */
export async function pptxToSlides(file: File): Promise<{ title: string; lines: string[] }[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const names = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => {
      const num = (s: string) => parseInt(/(\d+)/.exec(s)?.[1] ?? "0", 10);
      return num(a) - num(b);
    });

  const slides: { title: string; lines: string[] }[] = [];
  for (const [index, name] of names.entries()) {
    const xml = await zip.file(name)!.async("string");
    const lines = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
      .map((m) =>
        (m[1] ?? "")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&amp;/g, "&")
          .trim(),
      )
      .filter(Boolean);
    slides.push({ title: `Slide ${index + 1}`, lines });
  }
  return slides;
}

export function htmlToLines(html: string): string[] {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
  return stripped.split(/\n/).map((l) => l.trim());
}

export function csvEscape(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Split a text line into table-ish cells (2+ spaces, tabs or pipes). */
export function lineToCells(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
  if (/\s{2,}/.test(line)) return line.split(/\s{2,}/).map((c) => c.trim());
  if (line.includes("|")) return line.split("|").map((c) => c.trim());
  return [line.trim()];
}

export { degrees, PDFDocument };
