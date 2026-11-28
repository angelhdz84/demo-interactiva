import { z } from "zod";

/**
 * Contrato de demo v1.
 *
 * Lo produce el agente que construye la app (ver docs/demo/CONTRACT.md) y lo
 * consume este generador para crear tutorial.html. Es agnóstico de stack:
 * los comandos son strings opacos y los selectores son testids.
 */

export const RectSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  w: z.number().int().positive(),
  h: z.number().int().positive()
});

export const TargetSchema = z
  .object({
    testid: z.string().min(1).optional(),
    role: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    label: z.string().min(1).optional()
  })
  .refine((t) => Boolean(t.testid ?? t.label ?? t.role), {
    message: "target necesita testid, label o role"
  });

export const HighlightSchema = z.object({
  target: TargetSchema,
  label: z.string().optional(),
  rect: RectSchema.optional()
});

export const ExpectSchema = z
  .object({
    text: z.string().min(1).optional(),
    value: z.string().optional(),
    url: z.string().min(1).optional(),
    testid: z.string().min(1).optional(),
    visible: z.boolean().optional()
  })
  .refine((e) => Object.values(e).some((v) => v !== undefined), {
    message: "expect necesita al menos una comprobación"
  });

export const StepActionSchema = z.enum([
  "goto",
  "click",
  "type",
  "select",
  "press",
  "hover",
  "scroll",
  "focus",
  "wait",
  "expect"
]);

export const DemoStepSchema = z
  .object({
    id: z.string().min(1),
    action: StepActionSchema,
    route: z.string().min(1).optional(),
    target: TargetSchema.optional(),
    highlight: z.array(HighlightSchema).default([]),
    value: z.string().optional(),
    value_env: z.string().min(1).optional(),
    secret: z.boolean().default(false),
    say: z.string().min(1),
    hint: z.string().default(""),
    title: z.string().optional(),
    expect: ExpectSchema.optional(),
    wait_for: z.union([z.string(), z.number()]).optional(),
    rect: RectSchema.optional(),
    image: z.string().min(1).optional()
  })
  .superRefine((step, ctx) => {
    const needsTarget: Array<z.infer<typeof StepActionSchema>> = [
      "click",
      "type",
      "select",
      "press",
      "hover",
      "scroll"
    ];
    if (needsTarget.includes(step.action) && !step.target) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `action "${step.action}" requiere target` });
    }
    if (step.action === "goto" && !step.route) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'action "goto" requiere route' });
    }
    if (step.action === "type" && !step.value && !step.value_env) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'action "type" requiere value o value_env' });
    }
    if (step.action === "focus" && step.highlight.length === 0 && !step.target && !step.rect) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'action "focus" requiere highlight, target o rect' });
    }
  });

export const DemoTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  goal: z.string().min(1),
  role: z.string().min(1),
  account: z.string().min(1).optional(),
  start_route: z.string().min(1).default("/"),
  media: z.string().min(1).optional(),
  steps: z.array(DemoStepSchema).min(1)
});

export const BrandSchema = z
  .object({
    primary: z.string().optional(),
    primary_dark: z.string().optional(),
    accent: z.string().optional(),
    paper: z.string().optional(),
    ink: z.string().optional()
  })
  .default({});

export const ManifestSchema = z.object({
  contract: z.literal(1),
  app: z.object({
    name: z.string().min(1),
    base_url: z.string().url(),
    viewport: z
      .object({ width: z.number().int().positive(), height: z.number().int().positive() })
      .default({ width: 1280, height: 720 }),
    locale: z.string().default("es"),
    theme: z.enum(["light", "dark"]).default("light"),
    subtitle: z.string().optional(),
    brand: BrandSchema,
    fonts: z
      .object({
        serif: z.string().min(1).optional(),
        sans: z.string().min(1).optional()
      })
      .default({})
  }),
  run: z
    .object({
      install: z.string().optional(),
      start: z.string().optional(),
      stop: z.string().optional(),
      healthcheck: z.string().optional(),
      notes: z.string().optional()
    })
    .default({}),
  demo: z
    .object({
      dataset: z.string().optional(),
      seed: z.string().optional(),
      reset: z.string().optional(),
      frozen_date: z.string().optional(),
      mode_param: z.string().optional()
    })
    .default({}),
  auth: z
    .object({
      route: z.string().min(1).default("/login"),
      login: z.object({
        user: TargetSchema,
        pass: TargetSchema,
        submit: TargetSchema
      }),
      success: ExpectSchema.optional()
    })
    .optional(),
  accounts: z
    .array(
      z.object({
        id: z.string().min(1),
        role: z.string().min(1),
        user_env: z.string().min(1),
        pass_env: z.string().min(1)
      })
    )
    .default([]),
  tasks: z.array(DemoTaskSchema).min(1)
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type DemoTask = z.infer<typeof DemoTaskSchema>;
export type DemoStep = z.infer<typeof DemoStepSchema>;
export type Target = z.infer<typeof TargetSchema>;
export type Highlight = z.infer<typeof HighlightSchema>;
export type StepAction = z.infer<typeof StepActionSchema>;
export type Rect = z.infer<typeof RectSchema>;
export type Account = z.infer<typeof ManifestSchema>["accounts"][number];

export function parseManifest(input: unknown): Manifest {
  return ManifestSchema.parse(input);
}

/** Ruta del directorio de media de una tarea, relativa a docs/demo. */
export function taskMediaDir(task: DemoTask): string {
  return task.media ?? `media/${task.id}/`;
}

/** Nombre de captura esperado para un paso. */
export function stepImageName(step: DemoStep, index: number): string {
  if (step.image) return step.image;
  const slug = step.id.replace(/^[0-9]+[-_]/, "");
  return `${String(index + 1).padStart(2, "0")}-${slug}.png`;
}

/** Selector legible para Playwright a partir de un target del manifest. */
export function targetSelector(target: Target): string {
  if (target.testid) return `testid=${target.testid}`;
  if (target.label) return `label=${target.label}`;
  if (target.role) return target.name ? `role=${target.role}[name="${target.name}"]` : `role=${target.role}`;
  throw new Error("target sin selector utilizable");
}
