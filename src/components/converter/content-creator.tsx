import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  BookOpen,
  Check,
  Download,
  FileText,
  FileUp,
  Loader2,
  Presentation,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { analyzeContent } from "@/lib/content.functions";
import { createGuidePdf, createGuidePowerPoint } from "@/lib/content-export";
import { canReadContentFile, extractContentFromFile } from "@/lib/content-input";
import type { ContentGuide } from "@/lib/content.schema";

const INPUT_LIMIT = 180_000;
const ACCEPTED_FILES = ".pdf,.docx,.xlsx,.xls,.pptx,.txt,.md,.markdown,.csv,.tsv,.html,.htm,.log";

function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 5_000);
}

function safeBaseName(title: string) {
  return (
    title
      .trim()
      .replace(/[^\p{L}\p{N}-]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "fileforge-guide"
  );
}

export function ContentCreator({ open, onClose }: { open: boolean; onClose: () => void }) {
  const analyze = useServerFn(analyzeContent);
  const inputRef = useRef<HTMLInputElement>(null);
  const guidePreviewRef = useRef<HTMLElement | null>(null);
  const [source, setSource] = useState("");
  const [focus, setFocus] = useState("");
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [isReading, setIsReading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState<ContentGuide | null>(null);
  const [downloading, setDownloading] = useState<"pdf" | "pptx" | null>(null);

  useEffect(() => {
    if (guide) guidePreviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [guide]);

  const reset = () => {
    setSource("");
    setFocus("");
    setFileNames([]);
    setIsReading(false);
    setIsAnalyzing(false);
    setError(null);
    setGuide(null);
    setDownloading(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const addFiles = async (fileList: FileList | null) => {
    const incoming = Array.from(fileList ?? []);
    if (!incoming.length) return;
    setError(null);
    const unreadable = incoming.find((file) => !canReadContentFile(file));
    if (unreadable) {
      setError(`“${unreadable.name}” is not a supported text document.`);
      return;
    }
    const tooLarge = incoming.find((file) => file.size > 35 * 1024 * 1024);
    if (tooLarge) {
      setError(`“${tooLarge.name}” is larger than the 35 MB per-file limit.`);
      return;
    }
    setIsReading(true);
    try {
      const extracted = await Promise.all(
        incoming.map(async (file) => ({
          name: file.name,
          text: await extractContentFromFile(file),
        })),
      );
      const combined = extracted
        .map(({ name, text }) => `SOURCE FILE: ${name}\n${text}`)
        .join("\n\n");
      const nextSource = source ? `${source}\n\n${combined}` : combined;
      if (nextSource.length > INPUT_LIMIT) {
        setError(
          "This content is longer than the analysis limit. Shorten it or upload fewer files, then try again.",
        );
        return;
      }
      setSource(nextSource);
      setFileNames((current) => [...current, ...extracted.map(({ name }) => name)]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The document could not be read.");
    } finally {
      setIsReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const generate = async () => {
    setError(null);
    setGuide(null);
    setIsAnalyzing(true);
    try {
      const result = await analyze({ data: { content: source, focus } });
      setGuide(result);
    } catch {
      setError(
        "We couldn’t create the guide just now. Your content is still here—please try again in a moment.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const downloadGuide = async (format: "pdf" | "pptx") => {
    if (!guide) return;
    setDownloading(format);
    try {
      const blob =
        format === "pdf" ? await createGuidePdf(guide) : await createGuidePowerPoint(guide);
      saveBlob(blob, `${safeBaseName(guide.title)}.${format}`);
      toast.success(`${format === "pdf" ? "PDF" : "PowerPoint"} downloaded`);
    } catch (caught) {
      console.error("Guide export failed", caught);
      toast.error(
        `The ${format === "pdf" ? "PDF" : "PowerPoint"} could not be created. Please try again.`,
      );
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && close()}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] overflow-y-auto rounded-lg p-0 sm:max-h-[92vh] sm:max-w-3xl">
        <div className="flex items-start gap-3 border-b border-border p-4 pr-12 sm:gap-4 sm:p-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="size-5" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-xl">Create a guide or presentation</DialogTitle>
            <DialogDescription className="mt-1">
              Bring your content together into a detailed, easy-to-understand document with
              diagrams.
            </DialogDescription>
          </div>
        </div>

        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {error && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="source-content">Your content</Label>
              <div className="flex items-center gap-2">
                {source && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSource("");
                      setFileNames([]);
                    }}
                  >
                    <Trash2 className="size-3.5" /> Clear
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isReading}
                  onClick={() => inputRef.current?.click()}
                >
                  {isReading ? <Loader2 className="animate-spin" /> : <FileUp />}
                  Add documents
                </Button>
              </div>
            </div>
            <Textarea
              id="source-content"
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setError(null);
              }}
              placeholder="Paste your notes, lesson, report, research, or other source content here…"
              className="min-h-52 resize-y text-sm leading-6"
              maxLength={INPUT_LIMIT}
            />
            <input
              ref={inputRef}
              hidden
              multiple
              type="file"
              accept={ACCEPTED_FILES}
              onChange={(event) => void addFiles(event.target.files)}
            />
            <div className="flex flex-wrap items-start justify-between gap-2 text-xs text-muted-foreground">
              <span>PDF, Word, Excel, PowerPoint, text, CSV, HTML or Markdown</span>
              <span>
                {source.length.toLocaleString()} / {INPUT_LIMIT.toLocaleString()}
              </span>
            </div>
            {fileNames.length > 0 && (
              <p className="text-xs text-muted-foreground">Added: {fileNames.join(", ")}</p>
            )}
            {isReading && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Reading your documents on this device…
              </p>
            )}
          </section>

          <section className="space-y-2">
            <Label htmlFor="guide-focus">
              What should the guide focus on?{" "}
              <span className="font-normal text-muted-foreground">Optional</span>
            </Label>
            <Input
              id="guide-focus"
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              placeholder="For example: explain the process and include key dates"
              maxLength={500}
            />
          </section>

          <p className="rounded-md border border-border bg-muted/45 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
            Documents are read on your device. The extracted text is sent securely for analysis and
            is not saved here.
          </p>

          <Button
            type="button"
            className="w-full sm:w-auto"
            disabled={
              source.trim().length < 80 || source.length > INPUT_LIMIT || isReading || isAnalyzing
            }
            onClick={() => void generate()}
          >
            {isAnalyzing ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {isAnalyzing ? "Analyzing all the content…" : "Analyze and create"}
          </Button>

          {isAnalyzing && (
            <p className="text-sm text-muted-foreground">
              Organizing your source into clear sections and diagrams. Longer content can take a
              little while.
            </p>
          )}

          {guide && (
            <section
              ref={guidePreviewRef}
              className="space-y-5 border-t border-border pt-6"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-primary">YOUR GUIDE</p>
                  <h2 className="mt-1 text-2xl font-bold">{guide.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {guide.sections.length} sections · {guide.glossary.length} glossary terms
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={downloading !== null}
                    onClick={() => void downloadGuide("pdf")}
                  >
                    {downloading === "pdf" ? <Loader2 className="animate-spin" /> : <FileText />}
                    Download PDF
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={downloading !== null}
                    onClick={() => void downloadGuide("pptx")}
                  >
                    {downloading === "pptx" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Presentation />
                    )}
                    PowerPoint
                    <Download className="size-3.5" />
                  </Button>
                </div>
              </div>

              <article className="space-y-5 rounded-md border border-border bg-card p-4 sm:p-5">
                <div>
                  <h3 className="font-semibold">At a glance</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {guide.overview}
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold">Key takeaways</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
                    {guide.keyTakeaways.map((item, index) => (
                      <li key={`${index}-${item.slice(0, 30)}`}>{item}</li>
                    ))}
                  </ul>
                </div>
                {guide.sections.map((section, index) => (
                  <details
                    key={`${index}-${section.heading}`}
                    className="border-t border-border pt-4"
                    open={index === 0}
                  >
                    <summary className="cursor-pointer font-semibold">
                      {index + 1}. {section.heading.replace(/^(?:\d+(?:\.\d+)*[.):]?\s*)+/, "")}
                    </summary>
                    <div className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">
                      <p className="whitespace-pre-wrap">{section.explanation}</p>
                      {section.details.length > 0 && (
                        <ul className="list-disc space-y-1 pl-5">
                          {section.details.map((item, itemIndex) => (
                            <li key={`${itemIndex}-${item.slice(0, 30)}`}>{item}</li>
                          ))}
                        </ul>
                      )}
                      {section.keyPoints.length > 0 && (
                        <p>
                          <strong className="text-foreground">Key points:</strong>{" "}
                          {section.keyPoints.join(" · ")}
                        </p>
                      )}
                      {section.examples.length > 0 && (
                        <p>
                          <strong className="text-foreground">Examples:</strong>{" "}
                          {section.examples.join(" · ")}
                        </p>
                      )}
                      {section.diagram && (
                        <p className="flex items-center gap-2 rounded bg-muted/45 px-3 py-2">
                          <Check className="size-4 shrink-0 text-success" />
                          Diagram: {section.diagram.title} ({section.diagram.nodes.length} parts)
                        </p>
                      )}
                    </div>
                  </details>
                ))}
                {guide.glossary.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <h3 className="font-semibold">Glossary</h3>
                    <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                      {guide.glossary.map(({ term, definition }) => (
                        <div key={term}>
                          <dt className="text-sm font-medium">{term}</dt>
                          <dd className="text-sm leading-5 text-muted-foreground">{definition}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </article>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
