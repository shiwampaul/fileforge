// Lazy pdf.js loader (browser only).
type PdfJs = typeof import("pdfjs-dist");

let cached: Promise<PdfJs> | null = null;

export function getPdfJs(): Promise<PdfJs> {
  if (!cached) {
    cached = (async () => {
      const pdfjs = (await import("pdfjs-dist/legacy/build/pdf.min.mjs")) as unknown as PdfJs;
      const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    })();
  }
  return cached;
}

export interface PageText {
  page: number;
  lines: string[];
}

export async function extractPdfText(file: File): Promise<PageText[]> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  const pages: PageText[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; str: string }[]>();

    for (const item of content.items as { str: string; transform: number[] }[]) {
      if (!("str" in item) || !item.str) continue;
      const y = Math.round((item.transform[5] ?? 0) / 3) * 3;
      const arr = rows.get(y) ?? [];
      arr.push({ x: item.transform[4] ?? 0, str: item.str });
      rows.set(y, arr);
    }

    const lines = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) =>
        items
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      );

    pages.push({ page: i, lines });
    page.cleanup();
  }

  await task.destroy();
  return pages;
}

export async function renderPdfPages(
  file: File,
  scale = 2,
  onProgress?: (done: number, total: number) => void,
): Promise<HTMLCanvasElement[]> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  const canvases: HTMLCanvasElement[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    canvases.push(canvas);
    page.cleanup();
    onProgress?.(i, doc.numPages);
  }

  await task.destroy();
  return canvases;
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.92) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed"))), mime, quality);
  });
}
