import { z } from "zod";

const FillStepSchema = z.object({
  selector: z.string().min(1),
  value: z.string().optional(),
  value_env: z.string().optional()
});

export const TaskStepSchema = z.object({
  say: z.string().min(1),
  caption: z.string().optional(),
  goto: z.string().optional(),
  click: z.string().optional(),
  fill: z.array(FillStepSchema).optional(),
  press: z.string().optional(),
  wait_ms: z.number().int().nonnegative().optional(),
  expect_url_contains: z.string().optional(),
  expect_text: z.string().optional()
});

export const TaskSchema = z.object({
  id: z.string().min(1),
  role: z.string().min(1),
  goal: z.string().min(1),
  steps: z.array(TaskStepSchema).min(1)
});

export const ProjectConfigSchema = z.object({
  name: z.string().min(1),
  base_url: z.string().url(),
  source_path: z.string().optional(),
  serve_command: z.string().optional(),
  data_policy: z.literal("demo-only"),
  locale: z.string().default("es"),
  auth: z
    .object({
      strategy: z.enum(["form", "none"]).default("none"),
      login_url: z.string().optional(),
      username_env: z.string().optional(),
      password_env: z.string().optional(),
      username_selector: z.string().optional(),
      password_selector: z.string().optional(),
      submit_selector: z.string().optional(),
      success_url_contains: z.string().optional()
    })
    .default({ strategy: "none" }),
  record: z
    .object({
      viewport: z.object({ width: z.number().int(), height: z.number().int() }).default({ width: 1280, height: 720 }),
      color_scheme: z.enum(["light", "dark"]).default("light"),
      wait_after_action_ms: z.number().int().nonnegative().default(600),
      screenshot: z.enum(["on-step", "on-failure"]).default("on-step"),
      video: z
        .object({
          enabled: z.boolean().default(false),
          fps: z.number().int().min(1).max(60).default(30),
          show_actions: z.boolean().default(true)
        })
        .default({ enabled: false, fps: 30, show_actions: true }),
      browser: z
        .object({
          channel: z.string().optional(),
          executable_path: z.string().optional(),
          headless: z.boolean().default(true)
        })
        .default({ headless: true })
    })
    .default({
      viewport: { width: 1280, height: 720 },
      color_scheme: "light",
      wait_after_action_ms: 600,
      screenshot: "on-step",
      video: { enabled: false, fps: 30, show_actions: true },
      browser: { headless: true }
    }),
  render: z
    .object({
      docs_format: z.enum(["markdown", "mdx"]).default("markdown"),
      video: z.boolean().default(true),
      voice: z.enum(["local", "edge", "none"]).default("none"),
      subtitles: z.boolean().default(true)
    })
    .default({ docs_format: "markdown", video: true, voice: "none", subtitles: true }),
  tasks: z.array(TaskSchema).default([])
});

export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;
export type TaskConfig = z.infer<typeof TaskSchema>;
export type TaskStep = z.infer<typeof TaskStepSchema>;
