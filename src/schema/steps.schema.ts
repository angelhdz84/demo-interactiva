import { z } from "zod";

export const RectSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  w: z.number().int().positive(),
  h: z.number().int().positive()
});

export const ShotSchema = z.object({
  n: z.number().int().positive(),
  file: z.string().min(1),
  rect: RectSchema.nullable().default(null),
  action: z.enum(["goto", "click", "fill", "press", "wait", "assert", "note"]),
  target: z.string().optional(),
  value: z.string().optional(),
  say: z.string().min(1),
  caption: z.string().min(1),
  url: z.string().optional(),
  ts_ms: z.number().int().nonnegative().optional()
});

export const StepsDocumentSchema = z.object({
  version: z.literal(1).default(1),
  project: z.string().min(1),
  task: z.string().min(1),
  role: z.string().min(1),
  goal: z.string().min(1),
  base_url: z.string().url().optional(),
  locale: z.string().default("es"),
  generated_at: z.string().datetime().optional(),
  shots: z.array(ShotSchema).min(1)
});

export type Rect = z.infer<typeof RectSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type StepsDocument = z.infer<typeof StepsDocumentSchema>;

export function parseSteps(input: unknown): StepsDocument {
  return StepsDocumentSchema.parse(input);
}
