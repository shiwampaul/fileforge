import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { BookOpen, FileUp, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/converter/tool-icon";
import { ContentCreator } from "@/components/converter/content-creator";
import { ToolWorkspace } from "@/components/converter/tool-workspace";
import {
  CATEGORY_LABELS,
  TOOLS,
  toolsForFile,
  type Tool,
  type ToolCategory,
} from "@/lib/convert/tools";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FileForge — Convert files or create a content guide" },
      {
        name: "description",
        content:
          "Convert documents on your device or turn source material into clear, diagram-rich PDF guides and PowerPoint presentations.",
      },
      {
        property: "og:title",
        content: "FileForge — Convert files or create a guide from your content",
      },
      {
        property: "og:description",
        content:
          "Convert files, organize PDFs, or create a detailed, easy-to-read guide and presentation with diagrams.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const CATEGORY_ORDER: ToolCategory[] = [
  "convert-from-pdf",
  "convert-to-pdf",
  "organize",
  "secure",
  "images",
];

function Home() {
  const [activeTool, setActiveTool] = useState<Tool | null>(null);
  const [contentCreatorOpen, setContentCreatorOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [suggested, setSuggested] = useState<Tool[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => ({
        category,
        tools: TOOLS.filter((t) => t.category === category),
      })),
    [],
  );

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const files = Array.from(list);
    setPendingFiles(files);
    setSuggested(toolsForFile(files[0]!.name));
  };

  const openTool = (tool: Tool, files: File[] = []) => {
    setPendingFiles(files);
    setActiveTool(tool);
  };

  return (
    <div className="min-h-screen soft-surface">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5 sm:py-4 md:flex md:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="hero-surface flex size-9 shrink-0 items-center justify-center rounded-lg text-primary-foreground">
              <Zap className="size-4" strokeWidth={2.5} />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">FileForge</span>
          </div>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a className="transition-colors hover:text-foreground" href="#convert-from-pdf">
              From PDF
            </a>
            <a className="transition-colors hover:text-foreground" href="#convert-to-pdf">
              To PDF
            </a>
            <a className="transition-colors hover:text-foreground" href="#organize">
              Organize
            </a>
            <a className="transition-colors hover:text-foreground" href="#secure">
              Secure
            </a>
          </nav>
          <Button
            variant="outline"
            className="shrink-0 px-3 sm:px-4"
            onClick={() => setContentCreatorOpen(true)}
          >
            <BookOpen />
            <span>Create</span>
          </Button>
          <Button className="shrink-0 px-3 sm:px-4" onClick={() => inputRef.current?.click()}>
            <span className="sm:hidden">Convert</span>
            <span className="hidden sm:inline">Start a conversion</span>
          </Button>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-9 pb-7 text-center sm:px-5 sm:pt-14 sm:pb-10">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" />
            Every conversion can end in a password-locked file
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-3xl leading-tight font-extrabold sm:text-6xl sm:leading-[1.05]">
            Convert any document,
            <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              {" "}
              then lock it
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Convert files and organize PDFs on your device, or turn your source material into a
            clear, complete guide and presentation with diagrams.
          </p>

          <div
            data-active={dragging}
            className="dropzone mx-auto mt-7 max-w-2xl px-4 py-8 sm:mt-9 sm:px-6 sm:py-12"
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFiles(event.dataTransfer.files);
            }}
          >
            <FileUp className="mx-auto size-8 text-primary" />
            <p className="mt-4 text-lg font-semibold">Drop a file to begin</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We'll show you every format it can become.
            </p>
            <Button size="lg" className="mt-5" onClick={() => inputRef.current?.click()}>
              Choose a file
            </Button>
            <input
              ref={inputRef}
              type="file"
              hidden
              multiple
              onChange={(event) => handleFiles(event.target.files)}
            />

            {pendingFiles.length > 0 && (
              <div className="mt-6 rounded-lg border border-border bg-card p-4 text-left sm:mt-8 sm:p-5">
                <p className="truncate text-sm font-semibold">
                  {pendingFiles[0]!.name}
                  {pendingFiles.length > 1 && ` +${pendingFiles.length - 1} more`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {suggested.length
                    ? "Which format do you want?"
                    : "No conversion available for this file type."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {suggested.map((tool) => (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      key={tool.id}
                      onClick={() => openTool(tool, pendingFiles)}
                      className="h-auto min-h-8 whitespace-normal rounded-full px-3.5 py-1.5 text-left"
                    >
                      {tool.title}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mx-auto mt-8 flex max-w-2xl flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-success" /> File conversions on your device
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="size-3.5 text-success" /> AES-256 PDF passwords
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap className="size-3.5 text-success" /> No account needed
            </span>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-5 sm:px-5 sm:py-7">
          <div className="flex flex-col gap-4 border-y border-border py-6 sm:flex-row sm:items-center sm:justify-between sm:py-8">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <BookOpen className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xl font-bold sm:text-2xl">
                  Turn your content into a complete guide
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                  Paste your material or add documents. Get clear, section-by-section explanations,
                  key points, glossary and diagrams — then download as PDF or PowerPoint.
                </p>
              </div>
            </div>
            <Button
              className="w-full shrink-0 sm:w-auto"
              onClick={() => setContentCreatorOpen(true)}
            >
              <Sparkles /> Create a guide
            </Button>
          </div>
        </section>

        {grouped.map(({ category, tools }) => (
          <section
            key={category}
            id={category}
            className="mx-auto max-w-6xl scroll-mt-24 px-4 py-8 sm:px-5 sm:py-10"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
              <h2 className="text-2xl font-bold sm:text-3xl">{CATEGORY_LABELS[category]}</h2>
              <span className="text-sm text-muted-foreground">{tools.length} tools</span>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <Button
                  type="button"
                  variant="outline"
                  key={tool.id}
                  onClick={() => openTool(tool)}
                  className="tool-card group h-full min-h-40 w-full flex-col items-start justify-start whitespace-normal p-5 text-left"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ToolIcon name={tool.icon} className="size-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{tool.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{tool.description}</p>
                </Button>
              ))}
            </div>
          </section>
        ))}

        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-5 sm:py-14">
          <div className="hero-surface rounded-lg px-5 py-9 text-center text-primary-foreground sm:px-8 sm:py-12">
            <h2 className="text-2xl font-bold sm:text-3xl">Password protection on every result</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-primary-foreground/85">
              After each conversion you can download as-is or set a password. Protected results
              download directly as AES-256 encrypted PDFs.
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="mt-7"
              onClick={() => openTool(TOOLS.find((t) => t.id === "protect-pdf")!)}
            >
              Protect a PDF now
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        FileForge — file conversions run on your device. For AI-created guides, extracted text is
        sent securely for analysis and is not saved here.
      </footer>

      <ContentCreator open={contentCreatorOpen} onClose={() => setContentCreatorOpen(false)} />
      <ToolWorkspace
        tool={activeTool}
        initialFiles={pendingFiles}
        onClose={() => setActiveTool(null)}
      />
    </div>
  );
}
