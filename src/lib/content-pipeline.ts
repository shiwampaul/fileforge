import { contentGuideSchema, type ContentGuide } from "./content.schema";

export const CONTENT_ANALYSIS_CHUNK_SIZE = 14_000;
const MIN_ANALYSIS_INPUT_LENGTH = 80;

export function splitContentIntoChunks(
  content: string,
  maxChunkLength = CONTENT_ANALYSIS_CHUNK_SIZE,
): string[] {
  if (!Number.isInteger(maxChunkLength) || maxChunkLength < MIN_ANALYSIS_INPUT_LENGTH) {
    throw new RangeError(`Chunk length must be at least ${MIN_ANALYSIS_INPUT_LENGTH} characters.`);
  }

  const source = content.trim();
  if (!source) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < source.length) {
    let end = Math.min(start + maxChunkLength, source.length);

    if (end < source.length) {
      const minimumBoundary = start + Math.floor(maxChunkLength * 0.65);
      const paragraphBoundary = source.lastIndexOf("\n\n", end);
      const lineBoundary = source.lastIndexOf("\n", end);
      const wordBoundary = source.lastIndexOf(" ", end);

      if (paragraphBoundary >= minimumBoundary) {
        end = paragraphBoundary + 2;
      } else if (lineBoundary >= minimumBoundary) {
        end = lineBoundary + 1;
      } else if (wordBoundary >= minimumBoundary) {
        end = wordBoundary + 1;
      }
    }

    if (end <= start) end = Math.min(start + maxChunkLength, source.length);
    chunks.push(source.slice(start, end));
    start = end;
  }

  const finalChunk = chunks[chunks.length - 1];
  if (chunks.length > 1 && finalChunk && finalChunk.trim().length < MIN_ANALYSIS_INPUT_LENGTH) {
    const shortChunk = chunks.pop();
    const previousChunk = chunks.pop();
    if (shortChunk && previousChunk) chunks.push(previousChunk + shortChunk);
  }

  return chunks;
}

function uniqueStrings(values: string[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function uniqueGlossary(entries: ContentGuide["glossary"]) {
  const seen = new Set<string>();
  return entries.filter(({ term }) => {
    const key = term.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function joinWithinLimit(values: string[], limit: number) {
  let result = "";

  for (const value of values) {
    const text = value.trim();
    if (!text) continue;

    const separator = result ? "\n\n" : "";
    const available = limit - result.length - separator.length;
    if (available <= 0) break;
    if (text.length <= available) {
      result += separator + text;
      continue;
    }

    const shortened = text.slice(0, available);
    const lastSpace = shortened.lastIndexOf(" ");
    result += separator + (lastSpace > 0 ? shortened.slice(0, lastSpace) : shortened).trimEnd();
    break;
  }

  return result;
}

export function mergeContentGuides(guides: ContentGuide[]): ContentGuide {
  const firstGuide = guides[0];
  if (!firstGuide) throw new Error("At least one analyzed content part is required.");
  if (guides.length === 1) return firstGuide;

  return contentGuideSchema.parse({
    title: firstGuide.title,
    subtitle: firstGuide.subtitle,
    overview: joinWithinLimit(
      guides.map(({ overview }) => overview),
      6_000,
    ),
    keyTakeaways: uniqueStrings(guides.flatMap(({ keyTakeaways }) => keyTakeaways)).slice(0, 160),
    sections: guides.flatMap(({ sections }) => sections).slice(0, 320),
    glossary: uniqueGlossary(guides.flatMap(({ glossary }) => glossary)).slice(0, 420),
    conclusion: joinWithinLimit(
      guides.map(({ conclusion }) => conclusion),
      4_000,
    ),
  });
}