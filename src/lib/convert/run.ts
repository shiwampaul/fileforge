import { PDFDocument, StandardFonts, degrees, rgb } from "@cantoo/pdf-lib";
import * as XLSX from "xlsx";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, SectionType } from "docx";
import { canvasToBlob, extractPdfText, renderPdfPages } from "./pdfjs";
import {
  PDF_MIME,
  baseName,
  csvEscape,
  docxToLines,
  htmlToLines,
  imagesToPdf,
  lineToCells,
  parseRanges,
  pptxToSlides,
  sanitizeForPdf,
  textLinesToPdf,
} from "./helpers";
import { buildZip } from "./zipcrypto";
import { protectVideo, validateVideo } from "./video-protection";

export interface Output {
  name: string;
  blob: Blob;
  /** A PDF representation used when a non-PDF result must be password protected. */
  protectionPdf?: Blob;
  video?: boolean;
}

export type Options = Record<string, string>;
export type ProgressFn = (message: string, percent?: number) => void;

const num = (opts: Options, key: string, fallback: number) => {
  const v = parseFloat(opts[key] ?? "");
  return Number.isFinite(v) ? v : fallback;
};

const IMAGE_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const extOf = (name: string) => (/\.([^.]+)$/.exec(name)?.[1] ?? "").toLowerCase();

async function excelToPdfBlob(file: File): Promise<Blob> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const lines: string[] = [];
  for (const sheetName of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[sheetName]!, {
      header: 1,
      blankrows: false,
      raw: false,
    });
    lines.push(`# ${sheetName}`, "");
    const widths: number[] = [];
    rows.forEach((row) =>
      row.forEach((cell, i) => {
        widths[i] = Math.max(widths[i] ?? 0, String(cell ?? "").length);
      }),
    );
    rows.forEach((row) => {
      lines.push(
        row.map((cell, i) => String(cell ?? "").padEnd(Math.min(widths[i] ?? 0, 28))).join("  ").trimEnd(),
      );
    });
    lines.push("", "");
  }
  return textLinesToPdf(lines, { monospace: true, fontSize: 9 });
}

async function pptxToPdfBlob(file: File): Promise<Blob> {
  const slides = await pptxToSlides(file);
  const lines: string[] = [];
  slides.forEach((slide) => {
    lines.push(`# ${slide.title}`);
    slide.lines.forEach((l) => lines.push(l));
    lines.push("", "");
  });
  return textLinesToPdf(lines);
}

async function csvToPdfBlob(file: File): Promise<Blob> {
  const text = await file.text();
  const delimiter = file.name.toLowerCase().endsWith(".tsv") ? "\t" : ",";
  const rows = text
    .split(/\r?\n/)
    .filter((r) => r.trim())
    .map((r) => r.split(delimiter).map((c) => c.replace(/^"|"$/g, "").trim()));
  const widths: number[] = [];
  rows.forEach((row) =>
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i] ?? 0, cell.length);
    }),
  );
  const lines = rows.map((row) =>
    row.map((cell, i) => cell.padEnd(Math.min(widths[i] ?? 0, 24))).join("  ").trimEnd(),
  );
  return textLinesToPdf(lines, { monospace: true, fontSize: 9 });
}

/** Turn any supported document into a PDF so organize/secure tools can work on it. */
async function docToPdfBlob(file: File): Promise<Blob> {
  switch (extOf(file.name)) {
    case "docx":
      return textLinesToPdf(await docxToLines(file));
    case "xlsx":
    case "xls":
      return excelToPdfBlob(file);
    case "pptx":
      return pptxToPdfBlob(file);
    case "txt":
    case "md":
    case "markdown":
    case "log":
      return textLinesToPdf((await file.text()).split(/\r?\n/), { title: baseName(file.name) });
    case "csv":
    case "tsv":
      return csvToPdfBlob(file);
    case "html":
    case "htm":
      return textLinesToPdf(htmlToLines(await file.text()));
    case "jpg":
    case "jpeg":
    case "png":
    case "webp":
    case "gif":
    case "bmp":
      return imagesToPdf([file], "fit", 0);
    default:
      throw new Error(`Files of type .${extOf(file.name)} are not supported by this tool.`);
  }
}

async function loadPdf(file: File, password?: string) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    return await PDFDocument.load(bytes, {
      ...(password ? { password } : {}),
      updateMetadata: false,
    });
  } catch (error) {
    const message = String((error as Error)?.message ?? error);
    if (/password|encrypt/i.test(message)) {
      throw new Error(
        password
          ? "That password did not open this PDF."
          : "This PDF is password-protected. Use the Unlock PDF tool with its password first.",
      );
    }
    throw new Error("This file could not be read as a PDF.");
  }
}

async function savePdf(pdf: PDFDocument): Promise<Blob> {
  const bytes = await pdf.save({ useObjectStreams: true });
  return new Blob([bytes as unknown as BlobPart], { type: PDF_MIME });
}

function blobFromText(text: string, mime: string) {
  return new Blob([text], { type: `${mime};charset=utf-8` });
}

const OFFICE_PAGE_WIDTH_DXA = 11906;
const OFFICE_PAGE_WIDTH_PX = 794;

async function canvasToDataUrl(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await canvasToBlob(canvas, "image/png");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return `data:image/png;base64,${btoa(binary)}`;
}

async function pdfToExactWord(file: File, onProgress: ProgressFn): Promise<Blob> {
  const canvases = await renderPdfPages(file, 2, (done, total) =>
    onProgress(`Preserving page ${done} of ${total}…`, (done / total) * 80),
  );
  const sections = await Promise.all(
    canvases.map(async (canvas, index) => {
      const imageHeight = Math.round((OFFICE_PAGE_WIDTH_PX * canvas.height) / canvas.width);
      const pageHeight = Math.round((OFFICE_PAGE_WIDTH_DXA * canvas.height) / canvas.width);
      const png = new Uint8Array(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
      return {
        properties: {
          ...(index > 0 ? { type: SectionType.NEXT_PAGE } : {}),
          page: {
            size: { width: OFFICE_PAGE_WIDTH_DXA, height: pageHeight },
            margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0, gutter: 0 },
          },
        },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0, line: 1 },
            children: [
              new ImageRun({
                type: "png",
                data: png,
                transformation: { width: OFFICE_PAGE_WIDTH_PX, height: imageHeight },
                altText: {
                  title: `PDF page ${index + 1}`,
                  description: `Exact visual copy of PDF page ${index + 1}`,
                  name: `Page ${index + 1}`,
                },
              }),
            ],
          }),
        ],
      };
    }),
  );
  return Packer.toBlob(new Document({ sections }));
}

async function pdfToExactExcel(file: File, onProgress: ProgressFn): Promise<Blob> {
  const canvases = await renderPdfPages(file, 2, (done, total) =>
    onProgress(`Preserving page ${done} of ${total}…`, (done / total) * 70),
  );
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  for (const [index, canvas] of canvases.entries()) {
    const sheet = workbook.addWorksheet(`Page ${index + 1}`, {
      views: [{ showGridLines: false }],
      pageSetup: { fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0, right: 0, top: 0, bottom: 0, header: 0, footer: 0 } },
    });
    const targetWidth = 1000;
    const targetHeight = Math.round((targetWidth * canvas.height) / canvas.width);
    const imageId = workbook.addImage({ base64: await canvasToDataUrl(canvas), extension: "png" });
    sheet.addImage(imageId, { tl: { col: 0, row: 0 }, ext: { width: targetWidth, height: targetHeight } });
    const columnCount = Math.max(1, Math.ceil(targetWidth / 64));
    const rowCount = Math.max(1, Math.ceil(targetHeight / 20));
    for (let column = 1; column <= columnCount; column++) sheet.getColumn(column).width = 9;
    for (let row = 1; row <= rowCount; row++) sheet.getRow(row).height = 15;
  }

  onProgress("Building workbook…", 90);
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

async function pdfToExactPowerPoint(file: File, onProgress: ProgressFn): Promise<Blob> {
  const canvases = await renderPdfPages(file, 2, (done, total) =>
    onProgress(`Preserving page ${done} of ${total}…`, (done / total) * 75),
  );
  const first = canvases[0];
  if (!first) throw new Error("This PDF has no pages to convert.");
  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();
  const slideWidth = 10;
  const slideHeight = (slideWidth * first.height) / first.width;
  pptx.defineLayout({ name: "PDF_PAGE", width: slideWidth, height: slideHeight });
  pptx.layout = "PDF_PAGE";

  for (const canvas of canvases) {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    const pageRatio = canvas.width / canvas.height;
    const slideRatio = slideWidth / slideHeight;
    const width = pageRatio > slideRatio ? slideWidth : slideHeight * pageRatio;
    const height = pageRatio > slideRatio ? slideWidth / pageRatio : slideHeight;
    slide.addImage({
      data: await canvasToDataUrl(canvas),
      x: (slideWidth - width) / 2,
      y: (slideHeight - height) / 2,
      w: width,
      h: height,
    });
  }
  return (await pptx.write({ outputType: "blob" })) as Blob;
}

async function runToolInner(
  toolId: string,
  files: File[],
  opts: Options,
  onProgress: ProgressFn = () => {},
): Promise<Output[]> {
  if (files.length === 0) throw new Error("Please add a file first.");
  const opt = (key: string): string => opts[key] ?? "";
  const file = files[0]!;
  const stem = baseName(file.name);

  switch (toolId) {
    // ---------- To PDF ----------
    case "word-to-pdf": {
      onProgress("Reading document…");
      const lines = await docxToLines(file);
      return [{ name: `${stem}.pdf`, blob: await textLinesToPdf(lines) }];
    }

    case "excel-to-pdf": {
      onProgress("Reading workbook…");
      return [{ name: `${stem}.pdf`, blob: await excelToPdfBlob(file) }];
    }

    case "powerpoint-to-pdf": {
      onProgress("Reading slides…");
      return [{ name: `${stem}.pdf`, blob: await pptxToPdfBlob(file) }];
    }

    case "txt-to-pdf": {
      const text = await file.text();
      return [{ name: `${stem}.pdf`, blob: await textLinesToPdf(text.split(/\r?\n/), { title: stem }) }];
    }

    case "csv-to-pdf": {
      return [{ name: `${stem}.pdf`, blob: await csvToPdfBlob(file) }];
    }

    case "html-to-pdf": {
      const lines = htmlToLines(await file.text());
      return [{ name: `${stem}.pdf`, blob: await textLinesToPdf(lines) }];
    }

    case "image-to-pdf": {
      onProgress("Building PDF…");
      const blob = await imagesToPdf(files, (opt("fit") as "fit" | "a4") ?? "fit", num(opts, "margin", 0));
      return [{ name: `${files.length > 1 ? "images" : stem}.pdf`, blob }];
    }

    // ---------- From PDF ----------
    case "pdf-to-word": {
      if ((opt("layout") || "exact") === "exact") {
        onProgress("Recreating the original layout…");
        return [{ name: `${stem}.docx`, blob: await pdfToExactWord(file, onProgress) }];
      }
      onProgress("Extracting text…");
      const pages = await extractPdfText(file);
      const children: Paragraph[] = [];
      pages.forEach((page, index) => {
        children.push(
          new Paragraph({
            text: `Page ${page.page}`,
            heading: HeadingLevel.HEADING_2,
            pageBreakBefore: index > 0,
          }),
        );
        page.lines.forEach((line) =>
          children.push(new Paragraph({ children: [new TextRun(line)], spacing: { after: 120 } })),
        );
      });
      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      return [{ name: `${stem}.docx`, blob }];
    }

    case "pdf-to-excel": {
      if ((opt("layout") || "exact") === "exact") {
        onProgress("Recreating the original layout…");
        return [{ name: `${stem}.xlsx`, blob: await pdfToExactExcel(file, onProgress) }];
      }
      onProgress("Detecting rows and columns…");
      const pages = await extractPdfText(file);
      const wb = XLSX.utils.book_new();
      pages.forEach((page) => {
        const aoa = page.lines.filter((l) => l.trim()).map((line) => lineToCells(line));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa.length ? aoa : [[""]]), `Page ${page.page}`);
      });
      const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
      return [
        {
          name: `${stem}.xlsx`,
          blob: new Blob([out], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
        },
      ];
    }

    case "pdf-to-powerpoint": {
      if ((opt("layout") || "exact") === "exact") {
        onProgress("Recreating the original layout…");
        return [{ name: `${stem}.pptx`, blob: await pdfToExactPowerPoint(file, onProgress) }];
      }
      onProgress("Building slides…");
      const pages = await extractPdfText(file);
      const PptxGenJS = (await import("pptxgenjs")).default;
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_16x9";
      pages.forEach((page) => {
        const slide = pptx.addSlide();
        slide.addText((page.lines[0] as string | undefined) ?? `Page ${page.page}`, {
          x: 0.5,
          y: 0.3,
          w: 9,
          h: 0.8,
          fontSize: 24,
          bold: true,
        });
        const body = page.lines.slice(1).join("\n") || " ";
        slide.addText(body, { x: 0.5, y: 1.3, w: 9, h: 3.8, fontSize: 12, valign: "top" });
      });
      const blob = (await pptx.write({ outputType: "blob" })) as Blob;
      return [{ name: `${stem}.pptx`, blob }];
    }

    case "pdf-to-txt": {
      const pages = await extractPdfText(file);
      const text = pages.map((p) => `--- Page ${p.page} ---\n${p.lines.join("\n")}`).join("\n\n");
      return [{ name: `${stem}.txt`, blob: blobFromText(text, "text/plain") }];
    }

    case "pdf-to-csv": {
      const pages = await extractPdfText(file);
      const rows: string[] = [];
      pages.forEach((page) => {
        page.lines
          .filter((l) => l.trim())
          .forEach((line) => rows.push(lineToCells(line).map(csvEscape).join(",")));
      });
      return [{ name: `${stem}.csv`, blob: blobFromText(rows.join("\n"), "text/csv") }];
    }

    case "pdf-to-html": {
      const pages = await extractPdfText(file);
      const body = pages
        .map(
          (p) =>
            `<section class="page"><h2>Page ${p.page}</h2>${p.lines
              .filter((l) => l.trim())
              .map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
              .join("\n")}</section>`,
        )
        .join("\n");
      const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${stem}</title>
<style>body{font-family:system-ui,sans-serif;max-width:52rem;margin:3rem auto;padding:0 1.25rem;line-height:1.6;color:#1b1b1f}
h2{margin-top:2.5rem;font-size:1rem;letter-spacing:.08em;text-transform:uppercase;color:#8a8a94}
.page{border-top:1px solid #e6e6ea;padding-top:1rem}</style></head>
<body><h1>${stem}</h1>${body}</body></html>`;
      return [{ name: `${stem}.html`, blob: blobFromText(html, "text/html") }];
    }

    case "pdf-to-markdown": {
      const pages = await extractPdfText(file);
      const md = pages
        .map((p) => `## Page ${p.page}\n\n${p.lines.filter((l) => l.trim()).join("\n\n")}`)
        .join("\n\n---\n\n");
      return [{ name: `${stem}.md`, blob: blobFromText(`# ${stem}\n\n${md}\n`, "text/markdown") }];
    }

    case "pdf-to-image": {
      const format = opt("format") ?? "jpg";
      const scale = num(opts, "quality", 2);
      onProgress("Rendering pages…", 5);
      const canvases = await renderPdfPages(file, scale, (done, total) =>
        onProgress(`Rendering page ${done} of ${total}…`, (done / total) * 90),
      );
      const wanted = opt("pages")?.trim() ? parseRanges(opt("pages"), canvases.length) : canvases.map((_, i) => i);
      const outputs: Output[] = [];
      const pad = String(canvases.length).length;
      for (const index of wanted) {
        const blob = await canvasToBlob(canvases[index]!, (IMAGE_MIME[format] ?? "image/jpeg"), 0.92);
        outputs.push({ name: `${stem}-page-${String(index + 1).padStart(pad, "0")}.${format}`, blob });
      }
      if (!outputs.length) throw new Error("No pages matched that selection.");
      return outputs;
    }

    case "pdf-overview": {
      const columns = Math.max(1, Math.min(8, num(opts, "columns", 4)));
      onProgress("Rendering thumbnails…");
      const canvases = await renderPdfPages(file, 0.7, (done, total) =>
        onProgress(`Rendering page ${done} of ${total}…`, (done / total) * 80),
      );
      const cell = { w: 260, h: 340 };
      const gap = 18;
      const rows = Math.ceil(canvases.length / columns);
      const sheet = document.createElement("canvas");
      sheet.width = columns * cell.w + gap * (columns + 1);
      sheet.height = rows * cell.h + gap * (rows + 1);
      const ctx = sheet.getContext("2d")!;
      ctx.fillStyle = "#f6f6f8";
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      canvases.forEach((canvas, index) => {
        const col = index % columns;
        const row = Math.floor(index / columns);
        const x = gap + col * (cell.w + gap);
        const y = gap + row * (cell.h + gap);
        const scale = Math.min(cell.w / canvas.width, (cell.h - 26) / canvas.height);
        const w = canvas.width * scale;
        const h = canvas.height * scale;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, cell.w, cell.h);
        ctx.strokeStyle = "#dcdce2";
        ctx.strokeRect(x + 0.5, y + 0.5, cell.w - 1, cell.h - 1);
        ctx.drawImage(canvas, x + (cell.w - w) / 2, y + 8, w, h);
        ctx.fillStyle = "#6b6b76";
        ctx.font = "14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`Page ${index + 1}`, x + cell.w / 2, y + cell.h - 8);
      });

      const output = opt("output") ?? "pdf";
      if (output === "pdf") {
        const png = await canvasToBlob(sheet, "image/png");
        const pdf = await PDFDocument.create();
        const image = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));
        const page = pdf.addPage([image.width / 2, image.height / 2]);
        page.drawImage(image, { x: 0, y: 0, width: image.width / 2, height: image.height / 2 });
        return [{ name: `${stem}-overview.pdf`, blob: await savePdf(pdf) }];
      }
      const blob = await canvasToBlob(sheet, IMAGE_MIME[output] ?? "image/jpeg", 0.92);
      return [{ name: `${stem}-overview.${output}`, blob }];
    }

    // ---------- Images ----------
    case "image-convert": {
      const format = opt("format") ?? "jpg";
      const maxWidth = num(opts, "maxWidth", 0);
      const outputs: Output[] = [];
      for (const [index, item] of files.entries()) {
        onProgress(`Converting ${index + 1} of ${files.length}…`, ((index + 1) / files.length) * 90);
        const bitmap = await createImageBitmap(item);
        const scale = maxWidth > 0 && bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d")!;
        if (format === "jpg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        outputs.push({
          name: `${baseName(item.name)}.${format}`,
          blob: await canvasToBlob(canvas, (IMAGE_MIME[format] ?? "image/jpeg"), 0.92),
        });
      }
      return outputs;
    }

    // ---------- Organize ----------
    case "merge-pdf": {
      if (files.length < 2) throw new Error("Add at least two PDFs to merge.");
      const merged = await PDFDocument.create();
      for (const [index, item] of files.entries()) {
        onProgress(`Merging ${item.name}…`, ((index + 1) / files.length) * 90);
        const source = await loadPdf(item);
        const pages = await merged.copyPages(source, source.getPageIndices());
        pages.forEach((page) => merged.addPage(page));
      }
      return [{ name: "merged.pdf", blob: await savePdf(merged) }];
    }

    case "split-pdf": {
      const source = await loadPdf(file);
      const count = source.getPageCount();
      const groups: number[][] = [];
      const mode = opt("mode") ?? "each";

      if (mode === "each") {
        for (let i = 0; i < count; i++) groups.push([i]);
      } else if (mode === "ranges") {
        const chunks = (opt("ranges") ?? "").split(",").map((c) => c.trim()).filter(Boolean);
        if (!chunks.length) throw new Error("Enter at least one range, for example 1-3, 4-6.");
        chunks.forEach((chunk) => {
          const indexes = parseRanges(chunk, count);
          if (indexes.length) groups.push(indexes);
        });
      } else {
        const after = Math.max(1, Math.min(count - 1, num(opts, "after", 1)));
        groups.push(
          Array.from({ length: after }, (_, i) => i),
          Array.from({ length: count - after }, (_, i) => i + after),
        );
      }

      const outputs: Output[] = [];
      const pad = String(groups.length).length;
      for (const [index, indexes] of groups.entries()) {
        const doc = await PDFDocument.create();
        const pages = await doc.copyPages(source, indexes);
        pages.forEach((page) => doc.addPage(page));
        outputs.push({
          name: `${stem}-part-${String(index + 1).padStart(pad, "0")}.pdf`,
          blob: await savePdf(doc),
        });
      }
      return outputs;
    }

    case "remove-pages": {
      const source = await loadPdf(file);
      const count = source.getPageCount();
      const remove = parseRanges(opt("pages") ?? "", count);
      if (!remove.length) {
        throw new Error(
          opt("pages")?.trim()
            ? `This document only has ${count} page${count === 1 ? "" : "s"} — those page numbers don't exist.`
            : "Tell us which pages to delete, for example 2, 5-7.",
        );
      }
      if (remove.length === count) throw new Error("You cannot delete every page.");
      const keep = Array.from({ length: count }, (_, i) => i).filter((i) => !remove.includes(i));
      const doc = await PDFDocument.create();
      const pages = await doc.copyPages(source, keep);
      pages.forEach((page) => doc.addPage(page));
      return [{ name: `${stem}-edited.pdf`, blob: await savePdf(doc) }];
    }

    case "extract-pages": {
      const source = await loadPdf(file);
      const keep = parseRanges(opt("pages") ?? "", source.getPageCount());
      if (!keep.length) {
        throw new Error(
          opt("pages")?.trim()
            ? `This document only has ${source.getPageCount()} page${source.getPageCount() === 1 ? "" : "s"} — those page numbers don't exist.`
            : "Tell us which pages to keep, for example 1, 4-6.",
        );
      }
      const doc = await PDFDocument.create();
      const pages = await doc.copyPages(source, keep);
      pages.forEach((page) => doc.addPage(page));
      return [{ name: `${stem}-selected.pdf`, blob: await savePdf(doc) }];
    }

    case "rotate-pdf": {
      const doc = await loadPdf(file);
      const angle = num(opts, "angle", 90);
      const targets = opt("pages")?.trim()
        ? parseRanges(opt("pages"), doc.getPageCount())
        : doc.getPageIndices();
      targets.forEach((index) => {
        const page = doc.getPage(index);
        page.setRotation(degrees((page.getRotation().angle + angle) % 360));
      });
      return [{ name: `${stem}-rotated.pdf`, blob: await savePdf(doc) }];
    }

    case "compress-pdf": {
      const level = opt("level") ?? "recommended";
      if (level === "light") {
        const doc = await loadPdf(file);
        return [{ name: `${stem}-compressed.pdf`, blob: await savePdf(doc) }];
      }
      const scale = level === "strong" ? 1 : 1.4;
      const quality = level === "strong" ? 0.5 : 0.72;
      onProgress("Rendering pages…", 5);
      const canvases = await renderPdfPages(file, scale, (done, total) =>
        onProgress(`Compressing page ${done} of ${total}…`, (done / total) * 85),
      );
      const pdf = await PDFDocument.create();
      for (const canvas of canvases) {
        const jpeg = await canvasToBlob(canvas, "image/jpeg", quality);
        const image = await pdf.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
        const page = pdf.addPage([image.width * 0.72, image.height * 0.72]);
        page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
      }
      return [{ name: `${stem}-compressed.pdf`, blob: await savePdf(pdf) }];
    }

    // ---------- Secure ----------
    case "watermark-pdf": {
      const doc = await loadPdf(file);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const text = sanitizeForPdf(opt("text")?.trim() || "CONFIDENTIAL");
      const size = num(opts, "size", 48);
      const opacity = Math.min(1, Math.max(0.02, num(opts, "opacity", 20) / 100));
      const layout = opt("layout") ?? "diagonal";
      const targets = opt("pages")?.trim() ? parseRanges(opt("pages"), doc.getPageCount()) : doc.getPageIndices();
      const textWidth = font.widthOfTextAtSize(text, size);

      targets.forEach((index) => {
        const page = doc.getPage(index);
        const { width, height } = page.getSize();
        const common = { font, size, color: rgb(0.45, 0.45, 0.5), opacity };
        if (layout === "tile") {
          const stepX = textWidth + size * 2;
          const stepY = size * 4;
          for (let y = size; y < height; y += stepY) {
            for (let x = -textWidth; x < width; x += stepX) {
              page.drawText(text, { ...common, x, y, rotate: degrees(30) });
            }
          }
        } else if (layout === "center") {
          page.drawText(text, { ...common, x: (width - textWidth) / 2, y: height / 2 - size / 2 });
        } else {
          const angle = Math.atan2(height, width);
          const deg = (angle * 180) / Math.PI;
          const cx = width / 2 - (textWidth / 2) * Math.cos(angle);
          const cy = height / 2 - (textWidth / 2) * Math.sin(angle);
          page.drawText(text, { ...common, x: cx, y: cy, rotate: degrees(deg) });
        }
      });

      return [{ name: `${stem}-watermarked.pdf`, blob: await savePdf(doc) }];
    }

    case "protect-pdf": {
      const doc = await loadPdf(file);
      return [{ name: `${stem}.pdf`, blob: await savePdf(doc) }];
    }

    case "unlock-pdf": {
      if (!opt("password")) throw new Error("Enter the PDF's current password.");
      const doc = await loadPdf(file, opt("password"));
      return [{ name: `${stem}-unlocked.pdf`, blob: await savePdf(doc) }];
    }

    default:
      throw new Error("Unknown tool.");
  }
}

// Tools that work on PDF pages internally but accept any document type.
const UNIVERSAL_TOOLS = new Set([
  "merge-pdf",
  "split-pdf",
  "remove-pages",
  "extract-pages",
  "rotate-pdf",
  "compress-pdf",
  "watermark-pdf",
  "protect-pdf",
  "unlock-pdf",
]);

const EXT_TO_PDF_TOOL: Record<string, string> = {
  docx: "pdf-to-word",
  xlsx: "pdf-to-excel",
  xls: "pdf-to-excel",
  pptx: "pdf-to-powerpoint",
  txt: "pdf-to-txt",
  md: "pdf-to-markdown",
  csv: "pdf-to-csv",
  tsv: "pdf-to-csv",
  html: "pdf-to-html",
  htm: "pdf-to-html",
  jpg: "pdf-to-image",
  jpeg: "pdf-to-image",
  png: "pdf-to-image",
  webp: "pdf-to-image",
};

async function ensurePdf(file: File, onProgress: ProgressFn): Promise<File> {
  if (extOf(file.name) === "pdf") return file;
  onProgress(`Converting ${file.name} to PDF first…`);
  const blob = await docToPdfBlob(file);
  return new File([blob], `${baseName(file.name)}.pdf`, { type: PDF_MIME });
}

/** Convert a finished PDF output back into the source document's format. */
async function pdfBackToExt(output: Output, ext: string, onProgress: ProgressFn): Promise<Output[]> {
  const toolId = EXT_TO_PDF_TOOL[ext];
  if (!toolId) return [output];
  const pdfFile = new File([output.blob], output.name, { type: PDF_MIME });
  const opts: Options = IMAGE_MIME[ext]
    ? { format: ext === "jpeg" ? "jpg" : ext, quality: "2" }
    : { layout: "exact" };
  const converted = await runToolInner(toolId, [pdfFile], opts, onProgress);
  return converted.map((item) => ({ ...item, protectionPdf: output.blob }));
}

export async function runTool(
  toolId: string,
  files: File[],
  opts: Options,
  onProgress: ProgressFn = () => {},
): Promise<Output[]> {
  if (toolId === "protect-video") {
    const file = files[0];
    if (!file) throw new Error("Choose a video first.");
    validateVideo(file);
    return [{ name: file.name, blob: file, video: true }];
  }
  if (!UNIVERSAL_TOOLS.has(toolId) || files.every((f) => extOf(f.name) === "pdf")) {
    const outputs = await runToolInner(toolId, files, opts, onProgress);
    const source = files[0];
    if (files.length === 1 && source && extOf(source.name) === "pdf" &&
        ["pdf-to-word", "pdf-to-excel", "pdf-to-powerpoint"].includes(toolId)) {
      return outputs.map((output) =>
        output.name.toLowerCase().endsWith(".pdf") ? output : { ...output, protectionPdf: source },
      );
    }
    return outputs;
  }

  // Any-document mode: normalize every input to PDF, run the tool, then convert back.
  const pdfFiles: File[] = [];
  for (const [index, item] of files.entries()) {
    onProgress(`Preparing ${index + 1} of ${files.length}…`, (index / files.length) * 30);
    pdfFiles.push(await ensurePdf(item, onProgress));
  }
  const outputs = await runToolInner(toolId, pdfFiles, opts, (m, p) =>
    onProgress(m, p === undefined ? undefined : 30 + p * 0.6),
  );

  const exts = new Set(files.map((f) => extOf(f.name)));
  const target = opts["format"] === "pdf" || exts.size > 1 ? "pdf" : [...exts][0]!;
  if (target === "pdf") return outputs;

  onProgress("Converting back to your format…", 95);
  const converted: Output[] = [];
  for (const output of outputs) {
    converted.push(...(await pdfBackToExt(output, target, onProgress)));
  }
  return converted;
}

/** Password-protect finished outputs as directly-openable AES-256 PDFs. */
export async function protectOutputs(outputs: Output[], password: string, progress: ProgressFn = () => {}): Promise<Output[]> {
  const protectedOutputs: Output[] = [];

  for (const output of outputs) {
    if (output.video) {
      protectedOutputs.push(await protectVideo(output, password, progress));
      continue;
    }
    let pdfBlob = output.blob;
    if (!output.name.toLowerCase().endsWith(".pdf")) {
      pdfBlob = output.protectionPdf ?? await docToPdfBlob(new File([output.blob], output.name, { type: output.blob.type }));
    }
    const doc = await PDFDocument.load(new Uint8Array(await pdfBlob.arrayBuffer()), {
      updateMetadata: false,
    });
    doc.encrypt({ userPassword: password, ownerPassword: password, algorithm: "AES-256" });
    const bytes = await doc.save({ useObjectStreams: false });
    protectedOutputs.push({
      name: `${baseName(output.name)}-protected.pdf`,
      blob: new Blob([bytes as unknown as BlobPart], { type: PDF_MIME }),
    });
  }

  return protectedOutputs;
}

export async function zipOutputs(outputs: Output[], name = "converted.zip"): Promise<Output> {
  const entries = await Promise.all(
    outputs.map(async (o) => ({ name: o.name, data: new Uint8Array(await o.blob.arrayBuffer()) })),
  );
  return { name, blob: buildZip(entries) };
}
