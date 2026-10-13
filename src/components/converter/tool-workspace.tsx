import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, FileUp, Loader2, Lock, ShieldCheck, Unlock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ToolIcon } from "./tool-icon";
import type { Tool } from "@/lib/convert/tools";
import { protectOutputs, runTool, type Options, type Output } from "@/lib/convert/run";

type Stage = "files" | "working" | "password" | "done";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function download(output: Output) {
  const url = URL.createObjectURL(output.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = output.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function ToolWorkspace({
  tool,
  initialFiles,
  onClose,
}: {
  tool: Tool | null;
  initialFiles: File[];
  onClose: () => void;
}) {
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [options, setOptions] = useState<Options>({});
  const [stage, setStage] = useState<Stage>("files");
  const [progress, setProgress] = useState({ message: "", percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [wantsPassword, setWantsPassword] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const videoProtection = tool?.id === "protect-video";
  const forcedProtection = tool?.id === "protect-pdf" || videoProtection;

  useEffect(() => {
    if (!tool) return;
    setFiles(initialFiles);
    setStage("files");
    setOutputs([]);
    setError(null);
    setWantsPassword(forcedProtection ? true : null);
    setPassword("");
    setConfirmPassword("");
    const defaults: Options = {};
    tool.options?.forEach((option) => {
      if (option.default !== undefined) defaults[option.key] = String(option.default);
    });
    setOptions(defaults);
  }, [tool, initialFiles, forcedProtection]);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming || !tool) return;
    const list = Array.from(incoming);
    setFiles((current) => (tool.multiple ? [...current, ...list] : list.slice(0, 1)));
    setError(null);
  };

  const convert = async () => {
    if (!tool) return;
    setStage("working");
    setError(null);
    setProgress({ message: "Preparing…", percent: 4 });
    try {
      const result = await runTool(tool.id, files, options, (message, percent) =>
        setProgress({ message, percent: percent ?? 40 }),
      );
      setOutputs(result);
      setProgress({ message: "Done", percent: 100 });
      setStage("password");
    } catch (err) {
      setError((err as Error).message || "Something went wrong during conversion.");
      setStage("files");
    }
  };

  const applyPassword = async () => {
    if (password.length < (videoProtection ? 8 : 4)) {
      setError(`Use a password of at least ${videoProtection ? 8 : 4} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords don't match.");
      return;
    }
    setStage("working");
    setError(null);
    setProgress({ message: "Locking your file…", percent: 70 });
    try {
      setOutputs(await protectOutputs(outputs, password, (message, percent) => setProgress({ message, percent: percent ?? 70 })));
      setPassword("");
      setConfirmPassword("");
      setStage("done");
    } catch (err) {
      setError((err as Error).message || "The file could not be password-protected.");
      setStage("password");
    }
  };

  const downloadAll = async () => {
    if (outputs.length === 1) return download(outputs[0]!);
    outputs.forEach((output, index) => {
      window.setTimeout(() => download(output), index * 180);
    });
  };

  const isProtected = useMemo(() => outputs.some((o) => /-protected\.(pdf|html)$/.test(o.name)), [outputs]);

  if (!tool) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] overflow-y-auto rounded-lg p-0 sm:max-h-[92vh] sm:max-w-2xl">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border-b border-border p-4 pr-12 sm:gap-4 sm:p-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ToolIcon name={tool.icon} className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-xl">{tool.title}</DialogTitle>
            <DialogDescription className="mt-1">{tool.description}</DialogDescription>
          </div>
        </div>

        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {error && (
            <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
          )}

          {stage === "files" && (
            <>
              <div
                data-active={dragging}
                className="dropzone px-4 py-8 text-center sm:px-6 sm:py-10"
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  addFiles(event.dataTransfer.files);
                }}
              >
                <FileUp className="mx-auto size-7 text-primary" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  Drop {tool.multiple ? "files" : "a file"} here
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Accepted: {tool.accept}</p>
                <Button className="mt-4" variant="secondary" onClick={() => inputRef.current?.click()}>
                  Choose {tool.multiple ? "files" : "file"}
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  hidden
                  accept={tool.accept}
                  multiple={tool.multiple}
                  onChange={(event) => addFiles(event.target.files)}
                />
              </div>

              {files.length > 0 && (
                <ul className="space-y-2">
                  {files.map((file, index) => (
                    <li
                      key={`${file.name}-${index}`}
                      className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-3 text-sm sm:gap-3 sm:px-4"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                      <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              {tool.options && tool.options.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {tool.options.map((option) => (
                    <div key={option.key} className="space-y-2">
                      <Label htmlFor={option.key}>{option.label}</Label>
                      {option.type === "select" ? (
                        <Select
                          value={options[option.key] ?? String(option.default ?? "")}
                          onValueChange={(value) =>
                            setOptions((current) => ({ ...current, [option.key]: value }))
                          }
                        >
                          <SelectTrigger id={option.key}>
                            <SelectValue placeholder="Choose" />
                          </SelectTrigger>
                          <SelectContent>
                            {option.choices?.map((choice) => (
                              <SelectItem key={choice.value} value={choice.value}>
                                {choice.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id={option.key}
                          type={option.type === "number" ? "number" : option.type === "password" ? "password" : "text"}
                          placeholder={option.placeholder}
                          value={options[option.key] ?? ""}
                          onChange={(event) =>
                            setOptions((current) => ({ ...current, [option.key]: event.target.value }))
                          }
                        />
                      )}
                      {option.help && <p className="text-xs text-muted-foreground">{option.help}</p>}
                    </div>
                  ))}
                </div>
              )}

              <Button size="lg" className="w-full" disabled={files.length === 0} onClick={convert}>
                {tool.action}
              </Button>
              {videoProtection && <p className="text-sm text-muted-foreground">Up to 200 MB. Downloads as an encrypted HTML player, not MP4 or ZIP. Open it in a browser that runs local HTML files; some phone file viewers cannot. Standard video apps cannot open it.</p>}
            </>
          )}

          {stage === "working" && (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto size-8 animate-spin text-primary" />
              <p className="mt-4 text-sm font-medium">{progress.message}</p>
              <Progress className="mx-auto mt-4 max-w-sm" value={progress.percent} />
              <p className="mt-3 text-xs text-muted-foreground">
                Your file is processed on this device — nothing is uploaded.
              </p>
            </div>
          )}

          {stage === "password" && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 rounded-lg bg-success/10 px-4 py-3 text-sm text-foreground">
                <Check className="size-4 text-success" />
                {outputs.length === 1 ? "Your file is ready." : `${outputs.length} files are ready.`}
              </div>

              <div>
                <h3 className="text-base font-semibold">{videoProtection ? "Set your video password" : "Do you want this document password-protected?"}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {videoProtection ? "The downloaded player asks for your password on each fresh open. Ordinary video files do not support an opening password." : <>
                  Download a password-protected PDF directly, with no ZIP to extract.
                  Word, Excel, PowerPoint, text and image results become a PDF when protected.
                  </>}
                </p>
              </div>

              {!videoProtection && <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWantsPassword(true)}
                  data-selected={wantsPassword === true}
                  className="h-auto min-h-24 w-full flex-col items-start whitespace-normal rounded-lg p-4 text-left data-[selected=true]:border-primary data-[selected=true]:bg-primary/5"
                >
                  <Lock className="size-5 text-primary" />
                  <p className="mt-2 font-medium">Yes, protect it</p>
                  <p className="text-xs text-muted-foreground">Ask for a password before opening.</p>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWantsPassword(false)}
                  disabled={forcedProtection}
                  data-selected={wantsPassword === false}
                  className="h-auto min-h-24 w-full flex-col items-start whitespace-normal rounded-lg p-4 text-left data-[selected=true]:border-primary data-[selected=true]:bg-primary/5"
                >
                  <Unlock className="size-5 text-muted-foreground" />
                  <p className="mt-2 font-medium">No, thanks</p>
                  <p className="text-xs text-muted-foreground">Download the file as it is.</p>
                </Button>
              </div>}

              {wantsPassword === true && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm">Repeat password</Label>
                    <Input
                      id="confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground sm:col-span-2">
                    {videoProtection ? "Use at least 8 characters. Your password cannot be recovered. Anyone who unlocks a video can copy or record it; this is not DRM." : "Keep this password safe — it cannot be recovered. Non-PDF results are secured as a PDF that opens directly on phones."}
                  </p>
                </div>
              )}

              <Button
                size="lg"
                className="w-full"
                disabled={wantsPassword === null}
                onClick={() => (wantsPassword ? applyPassword() : setStage("done"))}
              >
                {wantsPassword ? "Protect and continue" : "Continue to download"}
              </Button>
            </div>
          )}

          {stage === "done" && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 rounded-lg bg-success/10 px-4 py-3 text-sm">
                {isProtected ? <ShieldCheck className="size-4 text-success" /> : <Check className="size-4 text-success" />}
                {isProtected ? "Protected and ready to download." : "Ready to download."}
              </div>

              <ul className="space-y-2">
                {outputs.map((output) => (
                  <li
                    key={output.name}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3 sm:px-4"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{output.name}</span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">{formatBytes(output.blob.size)}</span>
                    <Button className="px-2 sm:px-3" size="sm" variant="secondary" onClick={() => download(output)}>
                      <Download className="size-4" /> Download
                    </Button>
                  </li>
                ))}
              </ul>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <Button size="lg" className="w-full" onClick={downloadAll}>
                  <Download className="size-4" />
                  {outputs.length > 1 ? "Download all files" : "Download your file"}
                </Button>
                <Button className="w-full" size="lg" variant="outline" onClick={() => setStage("files")}>
                  Convert another
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
