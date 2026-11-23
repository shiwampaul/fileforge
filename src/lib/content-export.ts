import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";
import type { ContentGuide } from "./content.schema";

const PDF_COLORS = {
  ink: rgb(0.13, 0.16, 0.22),
  muted: rgb(0.38, 0.42, 0.49),
  red: rgb(0.72, 0.16, 0.2),
  teal: rgb(0.05, 0.42, 0.43),
  pale: rgb(0.95, 0.97, 0.96),
  line: rgb(0.79, 0.84, 0.83),
};

const PAGE = { width: 595.28, height: 841.89, margin: 48 };
const { width: PAGE_WIDTH, height: PAGE_HEIGHT, margin: MARGIN } = PAGE;

function clean(text: string) {
  return Array.from(text.replace(/[•●▪]/g, "- ").replace(/[→➜]/g, "->"))
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 255);
    })
    .join("");
}

function cleanHeading(text: string) {
  return clean(text).replace(/^(?:\d+(?:\.\d+)*[.)|:]?\s*)+/, "");
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, fontSize) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrapped(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  font: PDFFont,
  color = PDF_COLORS.ink,
  lineHeight = fontSize * 1.48,
) {
  const lines = wrapText(text, font, fontSize, maxWidth);
  lines.forEach((line, index) =>
    page.drawText(line, { x, y: y - index * lineHeight, size: fontSize, font, color }),
  );
  return y - lines.length * lineHeight;
}

function drawArrow(page: PDFPage, x1: number, y1: number, x2: number, y2: number) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const size = 6;
  page.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: 1.2,
    color: PDF_COLORS.teal,
  });
  page.drawLine({
    start: { x: x2, y: y2 },
    end: {
      x: x2 - size * Math.cos(angle - Math.PI / 6),
      y: y2 - size * Math.sin(angle - Math.PI / 6),
    },
    thickness: 1.2,
    color: PDF_COLORS.teal,
  });
  page.drawLine({
    start: { x: x2, y: y2 },
    end: {
      x: x2 - size * Math.cos(angle + Math.PI / 6),
      y: y2 - size * Math.sin(angle + Math.PI / 6),
    },
    thickness: 1.2,
    color: PDF_COLORS.teal,
  });
}

function drawDiagram(
  page: PDFPage,
  diagram: NonNullable<ContentGuide["sections"][number]["diagram"]>,
  startY: number,
  regular: PDFFont,
  bold: PDFFont,
) {
  const maxWidth = PAGE_WIDTH - 2 * MARGIN;
  const maxNodes = Math.min(diagram.nodes.length, 12);
  if (!maxNodes) return startY;
  const cols = maxNodes <= 3 ? maxNodes : 3;
  const rows = Math.ceil(maxNodes / cols);
  const gapX = 18;
  const gapY = 28;
  const nodeW = (maxWidth - gapX * (cols - 1)) / cols;
  const nodeH = 50;
  const endY = startY - rows * nodeH - (rows - 1) * gapY;

  page.drawText(clean(diagram.title).slice(0, 100), {
    x: MARGIN,
    y: startY + 10,
    size: 13,
    font: bold,
    color: PDF_COLORS.teal,
  });
  for (const connection of diagram.connections) {
    if (
      connection.from >= maxNodes ||
      connection.to >= maxNodes ||
      connection.from === connection.to
    )
      continue;
    const fromCol = connection.from % cols;
    const fromRow = Math.floor(connection.from / cols);
    const toCol = connection.to % cols;
    const toRow = Math.floor(connection.to / cols);
    const fromCenter = {
      x: MARGIN + fromCol * (nodeW + gapX) + nodeW / 2,
      y: startY - fromRow * (nodeH + gapY) - nodeH / 2,
    };
    const toCenter = {
      x: MARGIN + toCol * (nodeW + gapX) + nodeW / 2,
      y: startY - toRow * (nodeH + gapY) - nodeH / 2,
    };
    const angle = Math.atan2(toCenter.y - fromCenter.y, toCenter.x - fromCenter.x);
    const offset = Math.max(0, nodeW / 2 - 3);
    drawArrow(
      page,
      fromCenter.x + offset * Math.cos(angle),
      fromCenter.y + offset * Math.sin(angle),
      toCenter.x - offset * Math.cos(angle),
      toCenter.y - offset * Math.sin(angle),
    );
    if (connection.label) {
      const labelX = (fromCenter.x + toCenter.x) / 2;
      const labelY = (fromCenter.y + toCenter.y) / 2 + 5;
      page.drawText(clean(connection.label).slice(0, 24), {
        x: Math.min(Math.max(MARGIN, labelX - 28), PAGE_WIDTH - MARGIN - 56),
        y: labelY,
        size: 7,
        font: regular,
        color: PDF_COLORS.muted,
      });
    }
  }

  diagram.nodes.slice(0, maxNodes).forEach((label, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = MARGIN + col * (nodeW + gapX);
    const y = startY - row * (nodeH + gapY) - nodeH;
    page.drawRectangle({
      x,
      y,
      width: nodeW,
      height: nodeH,
      color: PDF_COLORS.pale,
      borderColor: PDF_COLORS.line,
      borderWidth: 0.8,
    });
    const lines = wrapText(label, bold, 9, nodeW - 16).slice(0, 3);
    lines.forEach((line, lineIndex) =>
      page.drawText(line, {
        x: x + 8,
        y: y + nodeH / 2 + ((lines.length - 1) * 11) / 2 - lineIndex * 11 - 3,
        size: 9,
        font: bold,
        color: PDF_COLORS.ink,
      }),
    );
  });
  return endY - 12;
}

export async function createGuidePdf(guide: ContentGuide): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  let pageNumber = 0;

  const addPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pageNumber += 1;
    y = PAGE_HEIGHT - MARGIN;
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 7,
      width: PAGE_WIDTH,
      height: 7,
      color: PDF_COLORS.red,
    });
    page.drawText(clean(guide.title).slice(0, 86), {
      x: MARGIN,
      y: 28,
      size: 8,
      font: regular,
      color: PDF_COLORS.muted,
    });
    page.drawText(String(pageNumber + 1), {
      x: PAGE_WIDTH - MARGIN - 18,
      y: 28,
      size: 8,
      font: regular,
      color: PDF_COLORS.muted,
    });
  };

  const keepSpace = (height: number) => {
    if (y - height < MARGIN + 24) addPage();
  };

  const heading = (text: string, size = 17) => {
    keepSpace(size * 1.8);
    page.drawText(clean(text).slice(0, 140), {
      x: MARGIN,
      y,
      size,
      font: bold,
      color: PDF_COLORS.teal,
    });
    y -= size * 1.65;
  };

  const paragraph = (
    text: string,
    options?: { size?: number; font?: PDFFont; indent?: number },
  ) => {
    const size = options?.size ?? 10.5;
    const font = options?.font ?? regular;
    const indent = options?.indent ?? 0;
    const lines = wrapText(text, font, size, PAGE_WIDTH - 2 * MARGIN - indent);
    for (const line of lines) {
      keepSpace(size * 1.55);
      page.drawText(line, { x: MARGIN + indent, y, size, font, color: PDF_COLORS.ink });
      y -= size * 1.48;
    }
    y -= 4;
  };

  const item = (text: string, number?: number) => {
    const prefix = number ? `${number}.` : "-";
    paragraph(`${prefix} ${text}`, { indent: 4 });
  };

  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 13,
    width: PAGE_WIDTH,
    height: 13,
    color: PDF_COLORS.red,
  });
  y -= 50;
  y = drawWrapped(
    page,
    clean(guide.title),
    MARGIN,
    y,
    PAGE_WIDTH - 2 * MARGIN,
    28,
    bold,
    PDF_COLORS.ink,
    34,
  );
  y -= 8;
  y = drawWrapped(
    page,
    clean(guide.subtitle),
    MARGIN,
    y,
    PAGE_WIDTH - 2 * MARGIN,
    13,
    regular,
    PDF_COLORS.muted,
    19,
  );
  y -= 30;
  heading("At a glance", 17);
  paragraph(guide.overview);
  heading("The most important points", 14);
  guide.keyTakeaways.forEach((takeaway, index) => item(takeaway, index + 1));

  guide.sections.forEach((section, sectionIndex) => {
    addPage();
    heading(`Section ${sectionIndex + 1}  |  ${cleanHeading(section.heading)}`, 19);
    paragraph(section.explanation);
    if (section.details.length) {
      heading("Full details", 13);
      section.details.forEach((detail) => item(detail));
    }
    if (section.keyPoints.length) {
      heading("Key points", 13);
      section.keyPoints.forEach((point) => item(point));
    }
    if (section.examples.length) {
      heading("Examples", 13);
      section.examples.forEach((example) => item(example));
    }
    if (section.diagram) {
      keepSpace(120);
      y = drawDiagram(page, section.diagram, y - 8, regular, bold);
      y -= 4;
    }
  });

  if (guide.glossary.length) {
    addPage();
    heading("Glossary", 19);
    guide.glossary.forEach(({ term, definition }) => {
      keepSpace(44);
      page.drawText(clean(term).slice(0, 100), {
        x: MARGIN,
        y,
        size: 11,
        font: bold,
        color: PDF_COLORS.teal,
      });
      y -= 16;
      paragraph(definition);
    });
  }
  addPage();
  heading("In conclusion", 19);
  paragraph(guide.conclusion);

  const bytes = await pdf.save();
  return new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
}

function cleanSlideText(text: string) {
  return Array.from(text)
    .map((character) => (character.charCodeAt(0) < 32 ? " " : character))
    .join("")
    .trim();
}

function cleanSlideHeading(text: string) {
  return cleanSlideText(text).replace(/^(?:\d+(?:\.\d+)*[.)|:]?\s*)+/, "");
}

export async function createGuidePowerPoint(guide: ContentGuide): Promise<Blob> {
  const { default: pptxgen } = await import("pptxgenjs");
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "FileForge";
  pptx.title = guide.title;
  pptx.subject = guide.subtitle;
  pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos" };

  const palette = {
    ink: "262A36",
    muted: "606B75",
    red: "B82934",
    teal: "147474",
    pale: "EFF5F3",
    line: "CCD8D5",
    white: "FFFFFF",
  };
  const addFooter = (slide: ReturnType<typeof pptx.addSlide>, index: number) => {
    slide.addShape(pptx.ShapeType.line, {
      x: 0.55,
      y: 7.07,
      w: 12.2,
      h: 0,
      line: { color: palette.line, width: 0.8 },
    });
    slide.addText(cleanSlideText(guide.title).slice(0, 92), {
      x: 0.58,
      y: 7.14,
      w: 10.5,
      h: 0.2,
      fontFace: "Aptos",
      fontSize: 9,
      color: palette.muted,
      margin: 0,
    });
    slide.addText(String(index), {
      x: 12,
      y: 7.12,
      w: 0.55,
      h: 0.2,
      fontFace: "Aptos",
      fontSize: 9,
      color: palette.muted,
      align: "right",
      margin: 0,
    });
  };
  let slideNumber = 0;
  const newSlide = () => {
    const slide = pptx.addSlide();
    slideNumber += 1;
    slide.background = { color: palette.white };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.18,
      h: 7.5,
      line: { color: palette.red, transparency: 100 },
      fill: { color: palette.red },
    });
    addFooter(slide, slideNumber);
    return slide;
  };
  const addHeading = (slide: ReturnType<typeof pptx.addSlide>, text: string, y = 0.42) => {
    slide.addText(cleanSlideText(text), {
      x: 0.65,
      y,
      w: 11.95,
      h: 0.67,
      fontFace: "Aptos Display",
      fontSize: 28,
      bold: true,
      color: palette.ink,
      breakLine: false,
      fit: "shrink",
      margin: 0,
    });
  };
  const addBullets = (
    slide: ReturnType<typeof pptx.addSlide>,
    items: string[],
    y: number,
    height: number,
  ) => {
    if (!items.length) return;
    slide.addText(
      items.map((text, index) => ({
        text: cleanSlideText(text),
        options: {
          bullet: { indent: 14 },
          hanging: 3,
          breakLine: index < items.length - 1,
          paraSpaceAfterPt: 9,
        },
      })),
      {
        x: 0.78,
        y,
        w: 11.5,
        h: height,
        fontFace: "Aptos",
        fontSize: 18,
        color: palette.ink,
        valign: "top",
        breakLine: false,
        fit: "shrink",
        margin: 0.03,
        paraSpaceAfter: 9,
        bullet: { indent: 15 },
      },
    );
  };
  const addDiagram = (
    slide: ReturnType<typeof pptx.addSlide>,
    diagram: NonNullable<ContentGuide["sections"][number]["diagram"]>,
    y: number,
  ) => {
    const nodes = diagram.nodes.slice(0, 12);
    if (!nodes.length) return;
    const columns = Math.min(nodes.length, 4);
    const rows = Math.ceil(nodes.length / columns);
    const startX = 0.75;
    const gap = 0.32;
    const boxW = (11.8 - (columns - 1) * gap) / columns;
    const boxH = Math.min(0.65, 1.35 / rows);
    slide.addText(cleanSlideText(diagram.title), {
      x: startX,
      y,
      w: 11.8,
      h: 0.28,
      fontFace: "Aptos",
      fontSize: 12,
      bold: true,
      color: palette.teal,
      margin: 0,
    });
    for (const connection of diagram.connections) {
      if (
        connection.from >= nodes.length ||
        connection.to >= nodes.length ||
        connection.from === connection.to
      )
        continue;
      const fromX = connection.from % columns;
      const fromY = Math.floor(connection.from / columns);
      const toX = connection.to % columns;
      const toY = Math.floor(connection.to / columns);
      const fromCenterX = startX + fromX * (boxW + gap) + boxW / 2;
      const fromCenterY = y + 0.45 + fromY * (boxH + 0.28) + boxH / 2;
      const toCenterX = startX + toX * (boxW + gap) + boxW / 2;
      const toCenterY = y + 0.45 + toY * (boxH + 0.28) + boxH / 2;
      slide.addShape(pptx.ShapeType.line, {
        x: Math.min(fromCenterX, toCenterX),
        y: Math.min(fromCenterY, toCenterY),
        w: Math.max(Math.abs(toCenterX - fromCenterX), 0.01),
        h: Math.abs(toCenterY - fromCenterY),
        flipV: (toCenterX - fromCenterX) * (toCenterY - fromCenterY) < 0,
        line: {
          color: palette.teal,
          width: 1.5,
          endArrowType: fromX < toX ? "triangle" : "none",
          beginArrowType: fromX > toX ? "triangle" : "none",
        },
      });
      if (connection.label) {
        slide.addText(cleanSlideText(connection.label).slice(0, 26), {
          x: Math.min(fromCenterX, toCenterX) + Math.abs(toCenterX - fromCenterX) / 2 - 0.45,
          y: Math.min(fromCenterY, toCenterY) + Math.abs(toCenterY - fromCenterY) / 2 - 0.08,
          w: 0.9,
          h: 0.2,
          fontFace: "Aptos",
          fontSize: 7,
          align: "center",
          color: palette.muted,
          margin: 0,
          fit: "shrink",
        });
      }
    }
    nodes.forEach((label, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      slide.addShape(pptx.ShapeType.roundRect, {
        x: startX + col * (boxW + gap),
        y: y + 0.47 + row * (boxH + 0.28),
        w: boxW,
        h: boxH,
        rectRadius: 0.08,
        line: { color: palette.line, width: 1 },
        fill: { color: palette.pale },
      });
      slide.addText(cleanSlideText(label), {
        x: startX + col * (boxW + gap) + 0.06,
        y: y + 0.49 + row * (boxH + 0.28),
        w: boxW - 0.12,
        h: boxH - 0.04,
        fontFace: "Aptos",
        fontSize: 11,
        bold: true,
        color: palette.ink,
        align: "center",
        valign: "middle",
        margin: 0.03,
        fit: "shrink",
      });
    });
  };

  let slide = newSlide();
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.18,
    y: 0,
    w: 13.15,
    h: 7.05,
    line: { color: palette.pale, transparency: 100 },
    fill: { color: palette.pale },
  });
  slide.addText(cleanSlideText(guide.title), {
    x: 0.85,
    y: 1.35,
    w: 11.6,
    h: 1.8,
    fontFace: "Aptos Display",
    fontSize: 38,
    bold: true,
    color: palette.ink,
    fit: "shrink",
    valign: "middle",
    margin: 0,
  });
  slide.addText(cleanSlideText(guide.subtitle), {
    x: 0.88,
    y: 3.25,
    w: 10.8,
    h: 0.95,
    fontFace: "Aptos",
    fontSize: 20,
    color: palette.muted,
    valign: "top",
    fit: "shrink",
    margin: 0,
  });

  slide = newSlide();
  addHeading(slide, "At a glance");
  slide.addText(cleanSlideText(guide.overview), {
    x: 0.75,
    y: 1.3,
    w: 11.7,
    h: 3,
    fontFace: "Aptos",
    fontSize: 22,
    color: palette.ink,
    valign: "top",
    fit: "shrink",
    margin: 0.04,
    breakLine: false,
  });
  addHeading(slide, "Key takeaways", 4.45);
  addBullets(slide, guide.keyTakeaways.slice(0, 5), 5.15, 1.72);
  for (let offset = 5; offset < guide.keyTakeaways.length; offset += 9) {
    const takeawaySlide = newSlide();
    addHeading(takeawaySlide, "Key takeaways — continued");
    addBullets(takeawaySlide, guide.keyTakeaways.slice(offset, offset + 9), 1.4, 5.4);
  }

  guide.sections.forEach((section, index) => {
    const details = [
      ...section.details,
      ...section.keyPoints.map((point) => `Key point: ${point}`),
    ];
    const chunks: string[][] = [];
    const perSlide = section.diagram ? 6 : 8;
    for (let i = 0; i < details.length; i += perSlide) chunks.push(details.slice(i, i + perSlide));
    const extraSlides = chunks.length > 1 ? chunks.slice(1) : [];
    const firstSlide = newSlide();
    addHeading(firstSlide, `${index + 1}. ${cleanSlideHeading(section.heading)}`);
    firstSlide.addText(cleanSlideText(section.explanation), {
      x: 0.75,
      y: 1.25,
      w: 11.8,
      h: 1.05,
      fontFace: "Aptos",
      fontSize: 16,
      color: palette.muted,
      valign: "top",
      fit: "shrink",
      margin: 0,
    });
    addBullets(
      firstSlide,
      chunks[0] ?? section.keyPoints.slice(0, 7),
      2.42,
      section.diagram ? 2.05 : 3.7,
    );
    if (section.diagram) addDiagram(firstSlide, section.diagram, 4.55);
    extraSlides.forEach((chunk, chunkIndex) => {
      const detailsSlide = newSlide();
      const isLastDetailSlide = chunkIndex === extraSlides.length - 1;
      const attachedExamples = isLastDetailSlide ? section.examples.slice(0, 4) : [];
      addHeading(detailsSlide, `${cleanSlideHeading(section.heading)} — more details`);
      addBullets(detailsSlide, chunk, 1.4, attachedExamples.length ? 3.45 : 5.4);
      if (attachedExamples.length) {
        detailsSlide.addText("Examples", {
          x: 0.85,
          y: 5.05,
          w: 11.5,
          h: 0.25,
          fontFace: "Aptos",
          fontSize: 11,
          bold: true,
          color: palette.red,
          margin: 0,
        });
        addBullets(detailsSlide, attachedExamples, 5.35, 1.45);
      }
    });
    const remainingExamples = section.examples.slice(extraSlides.length ? 4 : 0);
    for (let exampleOffset = 0; exampleOffset < remainingExamples.length; exampleOffset += 6) {
      const exampleSlide = newSlide();
      addHeading(exampleSlide, `${cleanSlideHeading(section.heading)} — examples`);
      addBullets(exampleSlide, remainingExamples.slice(exampleOffset, exampleOffset + 6), 1.4, 5.4);
    }
  });

  if (guide.glossary.length) {
    for (let offset = 0; offset < guide.glossary.length; offset += 8) {
      const glossarySlide = newSlide();
      addHeading(glossarySlide, offset === 0 ? "Glossary" : "Glossary — continued");
      const entries = guide.glossary.slice(offset, offset + 8);
      glossarySlide.addText(
        entries.map(({ term, definition }, index) => ({
          text: `${cleanSlideText(term)}: ${cleanSlideText(definition)}`,
          options: {
            bullet: { indent: 12 },
            hanging: 3,
            breakLine: index < entries.length - 1,
            paraSpaceAfterPt: 10,
          },
        })),
        {
          x: 0.85,
          y: 1.4,
          w: 11.45,
          h: 5.4,
          fontFace: "Aptos",
          fontSize: 15,
          color: palette.ink,
          valign: "top",
          breakLine: false,
          fit: "shrink",
          margin: 0.04,
          paraSpaceAfter: 10,
          bullet: { indent: 13 },
        },
      );
    }
  }
  const conclusion = newSlide();
  addHeading(conclusion, "In conclusion");
  conclusion.addText(cleanSlideText(guide.conclusion), {
    x: 0.8,
    y: 1.55,
    w: 11.65,
    h: 4.1,
    fontFace: "Aptos",
    fontSize: 22,
    color: palette.ink,
    valign: "top",
    fit: "shrink",
    margin: 0.04,
  });

  const output = await pptx.write({ outputType: "blob", compression: true });
  if (!(output instanceof Blob))
    throw new Error("The PowerPoint could not be created in this browser.");
  return output;
}
