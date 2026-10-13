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

const PDF_LAYOUT: ToolOption = {
  key: "layout",
  label: "Conversion style",
  type: "select",
  default: "exact",
  choices: [
    { value: "exact", label: "Exact layout — looks like the PDF" },
    { value: "editable", label: "Editable text — layout may change" },
  ],
  help: "Exact layout preserves fonts, spacing, images and page design. Editable mode lets you change the text.",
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
    description: "Preserve the original page design or extract editable text into Word.",
    icon: "FileType",
    category: "convert-from-pdf",
    accept: ".pdf",
    options: [PDF_LAYOUT],
    action: "Convert to Word",
  },
  {
    id: "pdf-to-excel",
    title: "PDF to Excel",
    description: "Preserve each original page or detect editable rows and columns.",
    icon: "Sheet",
    category: "convert-from-pdf",
    accept: ".pdf",
    options: [PDF_LAYOUT],
    action: "Convert to Excel",
  },
  {
    id: "pdf-to-powerpoint",
    title: "PDF to PowerPoint",
    description: "Preserve each PDF page exactly or create editable slide text.",
    icon: "Presentation",
    category: "convert-from-pdf",
    accept: ".pdf",
    options: [PDF_LAYOUT],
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
    title: "Merge documents",
    description: "Combine several files into one — PDF, Word, Excel, PowerPoint or images.",
    icon: "Combine",
    category: "organize",
    accept: DOC_ACCEPT,
    multiple: true,
    options: [OUTPUT_FORMAT],
    action: "Merge documents",
  },
  {
    id: "split-pdf",
    title: "Split document",
    description: "Split any document into single pages or custom ranges.",
    icon: "Scissors",
    category: "organize",
    accept: DOC_ACCEPT,
    options: [
      {
        key: "mode",
        label: "Split mode",
        type: "select",
        default: "each",
        choices: [
          { value: "each", label: "One file per page" },
          { value: "ranges", label: "Custom ranges" },
          { value: "after", label: "Split after page N" },
        ],
      },
      { key: "ranges", label: "Ranges", type: "text", placeholder: "1-3, 4-6, 7-", help: "Used for custom ranges." },
      { key: "after", label: "Split after page", type: "number", default: 1 },
      OUTPUT_FORMAT,
    ],
    action: "Split document",
  },
  {
    id: "remove-pages",
    title: "Delete pages",
    description: "Remove the pages you don't need — works on PDF, Word, Excel and more.",
    icon: "Trash2",
    category: "organize",
    accept: DOC_ACCEPT,
    options: [{ ...PAGES_OPTION, label: "Pages to delete", help: "For example 2, 5-7" }, OUTPUT_FORMAT],
    action: "Delete pages",
  },
  {
    id: "extract-pages",
    title: "Select pages",
    description: "Keep only the pages you pick, in that order — any document type.",
    icon: "FileCheck",
    category: "organize",
    accept: DOC_ACCEPT,
    options: [{ ...PAGES_OPTION, label: "Pages to keep", help: "For example 1, 4-6" }, OUTPUT_FORMAT],
    action: "Extract pages",
  },
  {
    id: "rotate-pdf",
    title: "Rotate pages",
    description: "Turn pages 90°, 180° or 270°.",
    icon: "RotateCw",
    category: "organize",
    accept: DOC_ACCEPT,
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
      OUTPUT_FORMAT,
    ],
    action: "Rotate pages",
  },
  {
    id: "compress-pdf",
    title: "Compress document",
    description: "Shrink the file size of PDF, Word, Excel, PowerPoint or images.",
    icon: "Minimize2",
    category: "organize",
    accept: DOC_ACCEPT,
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
      OUTPUT_FORMAT,
    ],
    action: "Compress document",
  },

  // ---- Secure ----
  {
    id: "protect-video",
    title: "Protect video / movie",
    description: "Encrypt a video with a password and download its private browser player.",
    icon: "Film",
    category: "secure",
    accept: ".mp4,.m4v,.webm,.mov",
    action: "Continue to password",
  },
  {
    id: "watermark-pdf",
    title: "Add watermark",
    description: "Stamp text across the pages of any document — PDF, Word, Excel and more.",
    icon: "Stamp",
    category: "secure",
    accept: DOC_ACCEPT,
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
      OUTPUT_FORMAT,
    ],
    action: "Add watermark",
  },
  {
    id: "protect-pdf",
    title: "Protect document",
    description: "Lock any document as a directly-openable, password-protected PDF.",
    icon: "Lock",
    category: "secure",
    accept: DOC_ACCEPT,
    action: "Protect document",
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
  organize: "Organize pages",
  secure: "Protect & watermark",
};

export function getTool(id: string) {
  return TOOLS.find((t) => t.id === id);
}

/** Organize & secure tools that accept any document type. */
const ORGANIZE_IDS = [
  "merge-pdf",
  "split-pdf",
  "extract-pages",
  "remove-pages",
  "rotate-pdf",
  "compress-pdf",
  "watermark-pdf",
  "protect-pdf",
];

/** Suggested tools for a dropped file, based on its extension. */
export function toolsForFile(fileName: string): Tool[] {
  const ext = (/\.([^.]+)$/.exec(fileName)?.[1] ?? "").toLowerCase();
  const map: Record<string, string[]> = {
    mp4: ["protect-video"],
    m4v: ["protect-video"],
    webm: ["protect-video"],
    mov: ["protect-video"],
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
    docx: ["word-to-pdf", ...ORGANIZE_IDS],
    xlsx: ["excel-to-pdf", ...ORGANIZE_IDS],
    xls: ["excel-to-pdf", ...ORGANIZE_IDS],
    pptx: ["powerpoint-to-pdf", ...ORGANIZE_IDS],
    txt: ["txt-to-pdf", ...ORGANIZE_IDS],
    md: ["txt-to-pdf", ...ORGANIZE_IDS],
    markdown: ["txt-to-pdf", ...ORGANIZE_IDS],
    log: ["txt-to-pdf", ...ORGANIZE_IDS],
    csv: ["csv-to-pdf", "excel-to-pdf", ...ORGANIZE_IDS],
    tsv: ["csv-to-pdf", ...ORGANIZE_IDS],
    html: ["html-to-pdf", ...ORGANIZE_IDS],
    htm: ["html-to-pdf", ...ORGANIZE_IDS],
    jpg: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    jpeg: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    png: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    webp: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    gif: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    bmp: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
    avif: ["image-to-pdf", "image-convert", ...ORGANIZE_IDS],
  };
  const ids = map[ext] ?? [];
  return ids.map((id) => getTool(id)!).filter(Boolean);
}
