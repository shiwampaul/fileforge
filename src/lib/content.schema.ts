import { z } from "zod";

const diagramSchema = z.object({
  title: z.string().max(180),
  nodes: z.array(z.string().max(180)).max(12),
  connections: z
    .array(
      z.object({
        from: z.number().int().min(0).max(11),
        to: z.number().int().min(0).max(11),
        label: z.string().max(120),
      }),
    )
    .max(24),
});

export const contentGuideSchema = z.object({
  title: z.string().min(1).max(180),
  subtitle: z.string().max(260),
  overview: z.string().min(1).max(6000),
  keyTakeaways: z.array(z.string().min(1).max(700)).min(1).max(12),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1).max(180),
        explanation: z.string().min(1).max(6000),
        details: z.array(z.string().max(1800)).max(24),
        keyPoints: z.array(z.string().max(700)).max(16),
        examples: z.array(z.string().max(1200)).max(8),
        diagram: diagramSchema.nullable(),
      }),
    )
    .min(1)
    .max(24),
  glossary: z
    .array(
      z.object({
        term: z.string().min(1).max(100),
        definition: z.string().min(1).max(700),
      }),
    )
    .max(32),
  conclusion: z.string().min(1).max(4000),
});

export const analyzeContentInputSchema = z.object({
  content: z.string().trim().min(80, "Add at least a few sentences to analyze.").max(180_000),
  focus: z.string().trim().max(500),
});

export type ContentGuide = z.infer<typeof contentGuideSchema>;
