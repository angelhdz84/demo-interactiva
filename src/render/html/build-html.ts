import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  stepImageName,
  taskMediaDir,
  type DemoStep,
  type DemoTask,
  type Manifest,
  type Rect
} from "../../schema/manifest.schema.js";
import type { LoadedManifest } from "../../demo/manifest.js";

type Overlay = { rect: Rect; value?: string; kind: "text" | "password"; editable?: boolean };

type SceneAction = "goto" | "type" | "click" | "focus" | "done";

type Scene = {
  id: string;
  chapter: string;
  image: string;
  rect: Rect | null;
  action: SceneAction;
  title: string;
  text: string;
  hint: string;
  expected: string;
  duration: number;
  overlays: Overlay[];
  typing?: { index: number; value: string; password?: boolean };
};

type Chapter = {
  id: string;
  title: string;
  role: string;
  goal: string;
  start: number;
  count: number;
};

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function dataUrl(file: string): string {
  const ext = path.extname(file).toLowerCase();
  const mime = MIME[ext] ?? "application/octet-stream";
  return `data:${mime};base64,${fs.readFileSync(file).toString("base64")}`;
}

const ACTION_MAP: Record<DemoStep["action"], SceneAction> = {
  goto: "goto",
  type: "type",
  click: "click",
  select: "click",
  press: "click",
  hover: "focus",
  scroll: "focus",
  focus: "focus",
  wait: "focus",
  expect: "focus"
};

function titleFor(step: DemoStep): string {
  if (step.title) return step.title;
  const first = step.say.split(/(?<=[.!?])\s+/)[0] ?? step.say;
  return first.length > 58 ? `${first.slice(0, 55).trim()}…` : first;
}

function expectedFor(step: DemoStep): string {
  const e = step.expect;
  if (e?.text) return e.text;
  if (e?.value) return `El campo muestra ${e.value}.`;
  if (e?.url) return `Se abre ${e.url}.`;
  if (e?.testid) return `El elemento ${e.testid} queda visible.`;
  return step.hint || step.title || step.say;
}

function durationFor(step: DemoStep, action: SceneAction): number {
  if (action === "goto" || action === "done") return 4200;
  const base = 3400 + Math.min(step.say.length, 200) * 18;
  return Math.round(Math.min(6800, Math.max(3600, base)));
}

function targetKey(step: DemoStep): string | null {
  const t = step.target;
  if (!t) return null;
  return t.testid ?? t.label ?? (t.role ? `${t.role}:${t.name ?? ""}` : null);
}

function imageFor(manifestDir: string, task: DemoTask, step: DemoStep, index: number): string {
  const file = path.join(manifestDir, taskMediaDir(task), stepImageName(step, index));
  if (!fs.existsSync(file)) {
    throw new Error(
      `Falta la captura del paso "${step.id}": ${path.relative(manifestDir, file).replace(/\\/g, "/")}`
    );
  }
  return dataUrl(file);
}

function buildTaskScenes(loaded: LoadedManifest, task: DemoTask): Scene[] {
  const { manifest, dir } = loaded;
  const scenes: Scene[] = [];
  const fields = new Map<string, Overlay>();

  task.steps.forEach((step, index) => {
    const action = ACTION_MAP[step.action];
    const key = targetKey(step);
    const rect =
      step.rect ??
      step.highlight[0]?.rect ??
      (key ? fields.get(key)?.rect : undefined) ??
      null;

    const overlays: Overlay[] = [...fields.values()].map((o) => ({ ...o }));
    let typing: Scene["typing"] | undefined;

    if (action === "type" && rect && key) {
      const overlay: Overlay = {
        rect,
        kind: step.secret ? "password" : "text",
        editable: true
      };
      const value = step.value ?? (step.value_env ? `[env:${step.value_env}]` : "");
      overlays.push(overlay);
      typing = { index: overlays.length - 1, value, password: step.secret };
    } else if (key && rect) {
      const existing = fields.get(key);
      fields.set(key, {
        rect,
        value: existing?.value,
        kind: step.secret ? "password" : "text"
      });
    }

    scenes.push({
      id: step.id,
      chapter: task.title,
      image: imageFor(dir, task, step, index),
      rect,
      action,
      title: titleFor(step),
      text: step.say,
      hint: step.hint || step.title || "Mira la zona resaltada.",
      expected: expectedFor(step),
      duration: durationFor(step, action),
      overlays,
      typing
    });

    // Un campo recién escrito queda visible en los pasos siguientes.
    if (action === "type" && key && rect) {
      const value = step.value ?? (step.value_env ? process.env[step.value_env] ?? "" : "");
      fields.set(key, {
        rect,
        value,
        kind: step.secret ? "password" : "text"
      });
    }
  });

  if (scenes.length > 0) {
    const last = scenes[scenes.length - 1];
    scenes.push({
      id: `${task.id}-done`,
      chapter: task.title,
      image: last.image,
      rect: null,
      action: "done",
      title: "Tutorial completado",
      text: `Ya completaste «${task.goal}». Puedes repetir el recorrido o pasar al modo Probar yo.`,
      hint: "Repite las veces que necesites.",
      expected: "Flujo dominado.",
      duration: 3600,
      overlays: last.overlays.map((o) => ({ ...o }))
    });
  }

  return scenes;
}

export type BuildResult = {
  out: string;
  scenes: number;
  chapters: number;
  bytes: number;
};

export async function buildTutorialHtml(loaded: LoadedManifest, outPath?: string): Promise<BuildResult> {
  const { manifest, dir } = loaded;
  const scenes: Scene[] = [];
  const chapters: Chapter[] = [];

  for (const task of manifest.tasks) {
    const taskScenes = buildTaskScenes(loaded, task);
    if (taskScenes.length === 0) continue;
    chapters.push({
      id: task.id,
      title: task.title,
      role: task.role,
      goal: task.goal,
      start: scenes.length,
      count: taskScenes.length
    });
    scenes.push(...taskScenes);
  }

  const fonts: string[] = [];
  const fontSerif = manifest.app.fonts?.serif;
  const fontSans = manifest.app.fonts?.sans;
  if (fontSans) {
    fonts.push(
      `@font-face{font-family:AppSans;src:url("${dataUrl(path.join(dir, fontSans))}");font-weight:100 900;font-display:swap}`
    );
  }
  if (fontSerif) {
    fonts.push(
      `@font-face{font-family:AppSerif;src:url("${dataUrl(path.join(dir, fontSerif))}");font-weight:600;font-display:swap}`
    );
  }

  const brand = manifest.app.brand ?? {};
  const brandVars = [
    brand.primary ? `--wine:${brand.primary}` : "",
    brand.primary_dark ? `--wine-2:${brand.primary_dark}` : "",
    brand.accent ? `--gold:${brand.accent}` : "",
    brand.paper ? `--paper:${brand.paper}` : "",
    brand.ink ? `--ink:${brand.ink}` : ""
  ]
    .filter(Boolean)
    .join(";");

  const payload = {
    project: manifest.app.name,
    subtitle: manifest.app.subtitle ?? `Tutorial interactivo · ${manifest.app.name}`,
    locale: manifest.app.locale,
    viewport: manifest.app.viewport,
    dataset: manifest.demo.dataset ?? "",
    scenes,
    chapters,
    fonts: { serif: Boolean(fontSerif), sans: Boolean(fontSans) }
  };

  const templatePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "template.html");
  const template = fs.readFileSync(templatePath, "utf8");
  const html = template
    .replace("__FONTS_CSS__", fonts.join("\n    "))
    .replace("__BRAND_CSS__", brandVars)
    .replace("__TUTORIAL_DATA__", JSON.stringify(payload).replace(/</g, "\\u003c"));

  const out = outPath ?? path.join(dir, "tutorial.html");
  fs.writeFileSync(out, html, "utf8");
  const bytes = fs.statSync(out).size;

  return { out, scenes: scenes.length, chapters: chapters.length, bytes };
}

export { buildTaskScenes };

export type { Scene, Chapter };
export type ManifestForBuild = Manifest;
