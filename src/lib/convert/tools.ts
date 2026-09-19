export type ToolCategory = "convert-to-pdf" | "convert-from-pdf" | "images" | "organize" | "secure";

export interface ToolOption {
  key: string;
  label: string;
  type: "select" | "text" | "number" | "password";
  choices?: { value: string; label: string }[];
  default?: string | number;
  placeholder?: string;
  help?: string;
}

export interface Tool {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: ToolCategory;
  accept: string;
  multiple?: boolean;
  options?: ToolOption[];
  action: string;
}

const IMAGE_FORMAT: ToolOption = {
  key: "format",
  label: "Output image format",
  type: "select",
  default: "jpg",
  choices: [
    { value: "jpg", label: "JPG" },
    { value: "png", label: "PNG" },
    { value: "webp", label: "WebP" },
  ],
};

/** Accepted by every organize/secure tool — any supported document type. */
const DOC_ACCEPT = ".pdf,.docx,.xlsx,.xls,.pptx,.txt,.md,.csv,.tsv,.html,.htm,.jpg,.jpeg,.png,.webp";

const OUTPUT_FORMAT: ToolOption = {
  key: "format",
  label: "Output format",
  type: "select",
  default: "original",
  choices: [
    { value: "original", label: "Same as my file" },
    { value: "pdf", label: "PDF" },
  ],
};

const PAGES_OPTION: ToolOption = {
  key: "pages",
  label: "Pages",
  type: "text",
  placeholder: "e.g. 1-3, 5, 8-",
  help: "Leave empty to apply to all pages.",
};

export const TOOLS: Tool[] = [
  // ---- To PDF ----
  {
    id: "word-to-pdf",
    title: "Word to PDF",
    description: "Turn .docx documents into clean, shareable PDFs.",
    icon: "FileType",
    category: "convert-to-pdf",
    accept: ".docx",
    action: "Convert to PDF",
  },
  {
    id: "excel-to-pdf",
    title: "Excel to PDF",
    description: "Every sheet of your workbook laid out as PDF pages.",
    icon: "Sheet",
    category: "convert-to-pdf",
    accept: ".xlsx,.xls,.csv",
    action: "Convert to PDF",
  },
  {
    id: "powerpoint-to-pdf",
    title: "PowerPoint to PDF",
    description: "Each slide's content becomes a PDF page.",
    icon: "Presentation",
    category: "convert-to-pdf",
    accept: ".pptx",
    action: "Convert to PDF",
  },
  {
    id: "txt-to-pdf",
    title: "TXT to PDF",
    description: "Plain text and Markdown into a paginated PDF.",
    icon: "FileText",
    category: "convert-to-pdf",
    accept: ".txt,.md,.markdown,.log",
    action: "Convert to PDF",
  },
  {
    id: "csv-to-pdf",
    title: "CSV to PDF",
    description: "Table data printed as a tidy PDF table.",
    icon: "Table",
    category: "convert-to-pdf",
    accept: ".csv,.tsv",
    action: "Convert to PDF",
  },
  {
    id: "html-to-pdf",
    title: "HTML to PDF",
    description: "Extract the text of an HTML file into a PDF.",
    icon: "Code",
    category: "convert-to-pdf",
    accept: ".html,.htm",
    action: "Convert to PDF",
  },
  {
    id: "image-to-pdf",
    title: "Image to PDF",
    description: "JPG, PNG or WebP images into one PDF — one image per page.",
    icon: "Images",
    category: "convert-to-pdf",
    accept: "image/*",
    multiple: true,
    options: [
      {
        key: "fit",
        label: "Page size",
        type: "select",
        default: "fit",
        choices: [
          { value: "fit", label: "Match image size" },
          { value: "a4", label: "A4 page" },
        ],
      },
      { key: "margin", label: "Margin (pt)", type: "number", default: 0 },
    ],
    action: "Convert to PDF",
  },

  // ---- From PDF ----
  {
    id: "pdf-to-word",
    title: "PDF to Word",
    description: "Editable .docx with the text of every page.",
    icon: "FileType",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to Word",
  },
  {
    id: "pdf-to-excel",
    title: "PDF to Excel",
    description: "Rows and columns detected from each page into .xlsx.",
    icon: "Sheet",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to Excel",
  },
  {
    id: "pdf-to-powerpoint",
    title: "PDF to PowerPoint",
    description: "One editable slide per PDF page.",
    icon: "Presentation",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to PowerPoint",
  },
  {
    id: "pdf-to-txt",
    title: "PDF to TXT",
    description: "Plain text extraction, page by page.",
    icon: "FileText",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Extract text",
  },
  {
    id: "pdf-to-csv",
    title: "PDF to CSV",
    description: "Table-like lines exported as comma separated values.",
    icon: "Table",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to CSV",
  },
  {
    id: "pdf-to-html",
    title: "PDF to HTML",
    description: "A styled HTML document built from your PDF text.",
    icon: "Code",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to HTML",
  },
  {
    id: "pdf-to-markdown",
    title: "PDF to Markdown",
    description: "Markdown with a heading per page.",
    icon: "Hash",
    category: "convert-from-pdf",
    accept: ".pdf",
    action: "Convert to Markdown",
  },
  {
    id: "pdf-to-image",
    title: "PDF to JPG / PNG / WebP",
    description: "Render every page as a high-resolution image.",
    icon: "Image",
    category: "convert-from-pdf",
    accept: ".pdf",
    options: [
      IMAGE_FORMAT,
      {
        key: "quality",
        label: "Resolution",
        type: "select",
        default: "2",
        choices: [
          { value: "1", label: "Screen (96 dpi)" },
          { value: "2", label: "High (192 dpi)" },
          { value: "3", label: "Print (288 dpi)" },
        ],
      },
      PAGES_OPTION,
    ],
    action: "Convert to images",
  },
  {
    id: "pdf-overview",
    title: "PDF page overview",
    description: "A contact sheet with a thumbnail of every page.",
    icon: "LayoutGrid",
    category: "convert-from-pdf",
    accept: ".pdf",
    options: [
      {
        key: "output",
        label: "Overview as",
        type: "select",
        default: "pdf",
        choices: [
          { value: "pdf", label: "PDF sheet" },
          { value: "jpg", label: "JPG image" },
          { value: "png", label: "PNG image" },
        ],
      },
      { key: "columns", label: "Thumbnails per row", type: "number", default: 4 },
    ],
    action: "Create overview",
  },

  // ---- Images ----
  {
    id: "image-convert",
    title: "Image converter",
    description: "Convert between JPG, PNG and WebP in bulk.",
    icon: "Repeat",
    category: "images",
    accept: "image/*",
    multiple: true,
    options: [
      IMAGE_FORMAT,
      { key: "maxWidth", label: "Max width (px, 0 = keep)", type: "number", default: 0 },
    ],
    action: "Convert images",
  },

  // ---- Organize ----
  {
    id: "merge-pdf",
    title: "Merge PDF",
    description: "Combine several PDFs into one, in your chosen order.",
    icon: "Combine",
    category: "organize",
    accept: ".pdf",
    multiple: true,
    action: "Merge PDFs",
  },
  {
    id: "split-pdf",
    title: "Split PDF",
    description: "Split into single pages or custom ranges.",
    icon: "Scissors",
    category: "organize",
    accept: ".pdf",
    options: [
      {
        key: "mode",
        label: "Split mode",
        type: "select",
        default: "each",
        choices: [
          { value: "each", label: "One PDF per page" },
          { value: "ranges", label: "Custom ranges" },
          { value: "after", label: "Split after page N" },
        ],
      },
      { key: "ranges", label: "Ranges", type: "text", placeholder: "1-3, 4-6, 7-", help: "Used for custom ranges." },
      { key: "after", label: "Split after page", type: "number", default: 1 },
    ],
    action: "Split PDF",
  },
  {
    id: "remove-pages",
    title: "Delete pages",
    description: "Remove the pages you don't need.",
    icon: "Trash2",
    category: "organize",
    accept: ".pdf",
    options: [{ ...PAGES_OPTION, label: "Pages to delete", help: "For example 2, 5-7" }],
    action: "Delete pages",
  },
  {
    id: "extract-pages",
    title: "Select pages",
    description: "Keep only the pages you pick, in that order.",
    icon: "FileCheck",
    category: "organize",
    accept: ".pdf",
    options: [{ ...PAGES_OPTION, label: "Pages to keep", help: "For example 1, 4-6" }],
    action: "Extract pages",
  },
  {
    id: "rotate-pdf",
    title: "Rotate pages",
    description: "Turn pages 90°, 180° or 270°.",
    icon: "RotateCw",
    category: "organize",
    accept: ".pdf",
    options: [
      {
        key: "angle",
        label: "Rotation",
        type: "select",
        default: "90",
        choices: [
          { value: "90", label: "90° clockwise" },
          { value: "180", label: "180°" },
          { value: "270", label: "90° counter-clockwise" },
        ],
      },
      PAGES_OPTION,
    ],
    action: "Rotate pages",
  },
  {
    id: "compress-pdf",
    title: "Compress PDF",
    description: "Shrink file size while keeping pages readable.",
    icon: "Minimize2",
    category: "organize",
    accept: ".pdf",
    options: [
      {
        key: "level",
        label: "Compression level",
        type: "select",
        default: "recommended",
        choices: [
          { value: "light", label: "Light — structure only, text stays selectable" },
          { value: "recommended", label: "Recommended — good balance" },
          { value: "strong", label: "Strong — smallest file" },
        ],
      },
    ],
    action: "Compress PDF",
  },

  // ---- Secure ----
  {
    id: "watermark-pdf",
    title: "Add watermark",
    description: "Stamp text across your pages.",
    icon: "Stamp",
    category: "secure",
    accept: ".pdf",
    options: [
      { key: "text", label: "Watermark text", type: "text", default: "CONFIDENTIAL" },
      {
        key: "layout",
        label: "Placement",
        type: "select",
        default: "diagonal",
        choices: [
          { value: "diagonal", label: "Diagonal" },
          { value: "center", label: "Centered" },
          { value: "tile", label: "Tiled" },
        ],
      },
      { key: "size", label: "Font size", type: "number", default: 48 },
      { key: "opacity", label: "Opacity (1-100)", type: "number", default: 20 },
      PAGES_OPTION,
    ],
    action: "Add watermark",
  },
  {
    id: "protect-pdf",
    title: "Protect PDF",
    description: "Lock a PDF with a password (AES-256).",
    icon: "Lock",
    category: "secure",
    accept: ".pdf",
    action: "Protect PDF",
  },
  {
    id: "unlock-pdf",
    title: "Unlock PDF",
    description: "Remove a password you know from a PDF.",
    icon: "LockOpen",
    category: "secure",
    accept: ".pdf",
    options: [{ key: "password", label: "Current password", type: "password", placeholder: "Document password" }],
    action: "Unlock PDF",
  },
];

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  "convert-to-pdf": "Convert to PDF",
  "convert-from-pdf": "Convert from PDF",
  images: "Image tools",
  organize: "Organize PDF",
  secure: "Secure PDF",
};

export function getTool(id: string) {
  return TOOLS.find((t) => t.id === id);
}

/** Suggested tools for a dropped file, based on its extension. */
export function toolsForFile(fileName: string): Tool[] {
  const ext = (/\.([^.]+)$/.exec(fileName)?.[1] ?? "").toLowerCase();
  const map: Record<string, string[]> = {
    pdf: [
      "pdf-to-word",
      "pdf-to-excel",
      "pdf-to-powerpoint",
      "pdf-to-txt",
      "pdf-to-csv",
      "pdf-to-html",
      "pdf-to-markdown",
      "pdf-to-image",
      "pdf-overview",
      "merge-pdf",
      "split-pdf",
      "remove-pages",
      "extract-pages",
      "rotate-pdf",
      "compress-pdf",
      "watermark-pdf",
      "protect-pdf",
      "unlock-pdf",
    ],
    docx: ["word-to-pdf"],
    xlsx: ["excel-to-pdf"],
    xls: ["excel-to-pdf"],
    pptx: ["powerpoint-to-pdf"],
    txt: ["txt-to-pdf"],
    md: ["txt-to-pdf"],
    markdown: ["txt-to-pdf"],
    log: ["txt-to-pdf"],
    csv: ["csv-to-pdf", "excel-to-pdf"],
    tsv: ["csv-to-pdf"],
    html: ["html-to-pdf"],
    htm: ["html-to-pdf"],
    jpg: ["image-to-pdf", "image-convert"],
    jpeg: ["image-to-pdf", "image-convert"],
    png: ["image-to-pdf", "image-convert"],
    webp: ["image-to-pdf", "image-convert"],
    gif: ["image-to-pdf", "image-convert"],
    bmp: ["image-to-pdf", "image-convert"],
    avif: ["image-to-pdf", "image-convert"],
  };
  const ids = map[ext] ?? [];
  return ids.map((id) => getTool(id)!).filter(Boolean);
}
