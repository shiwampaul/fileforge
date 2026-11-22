import * as XLSX from "xlsx";
import { docxToLines, htmlToLines, pptxToSlides } from "@/lib/convert/helpers";
import { extractPdfText } from "@/lib/convert/pdfjs";

const TEXT_EXTENSIONS = new Set([
  "csv",
  "docx",
  "htm",
  "html",
  "log",
  "md",
  "markdown",
  "pdf",
  "pptx",
  "tsv",
  "txt",
  "xls",
  "xlsx",
]);

function extension(name: string) {
  return name.match(/\.([^.]+)$/)?.[1]?.toLowerCase() ?? "";
}

export function canReadContentFile(file: File) {
  return TEXT_EXTENSIONS.has(extension(file.name));
}

export async function extractContentFromFile(file: File): Promise<string> {
  const ext = extension(file.name);
  if (ext === "pdf") {
    const pages = await extractPdfText(file);
    const content = pages.map((page) => `Page ${page.page}\n${page.lines.join("\n")}`).join("\n\n");
    if (!content.trim()) {
      throw new Error(
        `${file.name} has no selectable text. Scanned image-only PDFs cannot be read yet.`,
      );
    }
    return content;
  }
  if (ext === "docx") return (await docxToLines(file)).join("\n");
  if (ext === "pptx") {
    return (await pptxToSlides(file))
      .map((slide) => `${slide.title}\n${slide.lines.join("\n")}`)
      .join("\n\n");
  }
  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    return workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name];
      return sheet ? `Sheet: ${name}\n${XLSX.utils.sheet_to_csv(sheet)}` : `Sheet: ${name}`;
    }).join("\n\n");
  }
  const text = await file.text();
  if (ext === "html" || ext === "htm") return htmlToLines(text).join("\n");
  return text;
}
