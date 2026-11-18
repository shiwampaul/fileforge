# Content-to-PDF and PowerPoint creator

## What to build
Add a new FileForge tool where a person can paste text or upload readable documents, have the full content reorganized into a detailed, simple-language guide, inspect the result, and download a polished PDF or PowerPoint with diagrams.

## Implementation
- Add a focused content-creator workspace with paste/upload input, optional focus, progress and recovery states, a readable section preview, and PDF/PowerPoint download actions that work on phones.
- Extract text in the browser from supported document files. Send extracted text—not original files—to a validated TanStack server function and Lovable AI Gateway. Ask for thorough coverage of facts, steps, examples, qualifications, and numbers, plus diagram-ready structures; do not invent unsupported claims. Do not persist source or generated content.
- Build the PDF with readable page breaks and vector diagrams; build the PowerPoint with one or more slides per section, editable text, and diagrams. Use existing browser-safe project libraries.
- Add an obvious entry point on the existing homepage and correct privacy wording so AI analysis is clearly distinguished from local file conversions.
- Record the AI/server boundary decision in AGENTS.md and track this feature in roadmap.md.

## Technical details
Use `@lovable.dev/ai-gateway` from a `createServerFn` handler with the workspace's zero-retention text model, generated model types, strict structured JSON output, Zod input validation, and bounded input/output. Keep extraction and artifact rendering in the browser. Avoid a database because this feature does not need saved content.

## Verification
Run the project typecheck, verify the latest preview build log, and use the live preview to test content entry, analysis, structured results, both downloads, and a narrow-phone viewport.
