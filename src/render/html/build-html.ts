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
  role: string;
  route: string;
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

const HTML_DIR = path.dirname(fileURLToPath(import.meta.url));

function dataUrl(file: string): string {
  const ext = path.extname(file).toLowerCase();
  const mime = MIME[ext] ?? "application/octet-stream";
  return `data:${mime};base64,${fs.readFileSync(file).toString("base64")}`;
}

function readAsset(name: string): string {
  return fs.readFileSync(path.join(HTML_DIR, name), "utf8");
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

/** Ruta absoluta de la captura de un paso, con error claro si falta. */
function shotFile(manifestDir: string, task: DemoTask, step: DemoStep, index: number): string {
  const file = path.join(manifestDir, taskMediaDir(task), stepImageName(step, index));
  if (!fs.existsSync(file)) {
    throw new Error(
      `Falta la captura del paso "${step.id}": ${path.relative(manifestDir, file).replace(/\\/g, "/")}`
    );
  }
  return file;
}

type ImageOf = (task: DemoTask, step: DemoStep, index: number) => string;

function buildTaskScenes(loaded: LoadedManifest, task: DemoTask, imageOf: ImageOf): Scene[] {
  const scenes: Scene[] = [];
  // Solo se recuerda el rect: el valor escrito ya está en la captura del paso siguiente,
  // y guardarlo aquí incrustaba credenciales en el HTML.
  const rects = new Map<string, Rect>();
  // Ruta visible en la barra del navegador simulado: se arrastra entre pasos.
  let route = task.start_route || "/";

  task.steps.forEach((step, index) => {
    if (step.route) route = step.route;
    const action = ACTION_MAP[step.action];
    const key = targetKey(step);
    const rect =
      step.rect ??
      step.highlight[0]?.rect ??
      (key ? rects.get(key) : undefined) ??
      null;

    const overlays: Overlay[] = [];
    let typing: Scene["typing"] | undefined;

    if (action === "type" && rect && key) {
      overlays.push({ rect, kind: step.secret ? "password" : "text", editable: true });
      const value = step.value ?? (step.value_env ? `[env:${step.value_env}]` : "");
      typing = { index: 0, value, password: step.secret };
    }
    if (key && rect) rects.set(key, rect);

    scenes.push({
      id: step.id,
      chapter: task.title,
      role: task.role,
      route,
      image: imageOf(task, step, index),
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
  });

  if (scenes.length > 0) {
    const last = scenes[scenes.length - 1];
    scenes.push({
      id: `${task.id}-done`,
      chapter: task.title,
      role: task.role,
      route: last.route,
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

function buildScenes(loaded: LoadedManifest, imageOf: ImageOf): { scenes: Scene[]; chapters: Chapter[] } {
  const scenes: Scene[] = [];
  const chapters: Chapter[] = [];

  for (const task of loaded.manifest.tasks) {
    const taskScenes = buildTaskScenes(loaded, task, imageOf);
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

  return { scenes, chapters };
}

function fontsCss(loaded: LoadedManifest): string {
  const { manifest, dir } = loaded;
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
  return fonts.join("\n    ");
}

function brandCss(loaded: LoadedManifest): string {
  const brand = loaded.manifest.app.brand ?? {};
  return [
    brand.primary ? `--wine:${brand.primary}` : "",
    brand.primary_dark ? `--wine-2:${brand.primary_dark}` : "",
    brand.accent ? `--gold:${brand.accent}` : "",
    brand.paper ? `--paper:${brand.paper}` : "",
    brand.ink ? `--ink:${brand.ink}` : ""
  ]
    .filter(Boolean)
    .join(";");
}

function playerCss(loaded: LoadedManifest): string {
  return readAsset("player.css")
    .replace("__FONTS_CSS__", fontsCss(loaded))
    .replace("__BRAND_CSS__", brandCss(loaded));
}

function payloadFor(loaded: LoadedManifest, scenes: Scene[], chapters: Chapter[]) {
  const { manifest } = loaded;
  return {
    project: manifest.app.name,
    subtitle: manifest.app.subtitle ?? `Tutorial interactivo · ${manifest.app.name}`,
    locale: manifest.app.locale,
    viewport: manifest.app.viewport,
    dataset: manifest.demo.dataset ?? "",
    scenes,
    chapters,
    fonts: { serif: Boolean(manifest.app.fonts?.serif), sans: Boolean(manifest.app.fonts?.sans) }
  };
}

function fillPage(headAssets: string, dataScript: string, playerScript: string): string {
  return readAsset("page.html")
    .replace("__HEAD_ASSETS__", headAssets)
    .replace("__DATA_SCRIPT__", dataScript)
    .replace("__PLAYER_SCRIPT__", playerScript);
}

/** WebP con el Chrome de Playwright: Node no trae codificador propio. */
async function openEncoder() {
  const { launchBrowser } = await import("../../record/browser.js");
  const browser = await launchBrowser({ headless: true });
  const page = await browser.newPage();
  return {
    async encode(png: Buffer, quality = 0.9): Promise<Buffer> {
      const base64 = png.toString("base64");
      const encoded = await page.evaluate(
        async ({ base64, quality }) => {
          const img = new Image();
          img.src = `data:image/png;base64,${base64}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) return "";
          ctx.drawImage(img, 0, 0);
          return canvas.toDataURL("image/webp", quality).split(",")[1] ?? "";
        },
        { base64, quality }
      );
      if (!encoded) throw new Error("El navegador no pudo codificar WebP");
      return Buffer.from(encoded, "base64");
    },
    close: () => browser.close()
  };
}

export type BuildResult = {
  out: string;
  scenes: number;
  chapters: number;
  bytes: number;
  media?: number;
};

/** Un solo archivo con todo embebido (modo legado). */
export async function buildTutorialHtml(loaded: LoadedManifest, outPath?: string): Promise<BuildResult> {
  const { dir } = loaded;
  const { scenes, chapters } = buildScenes(loaded, (task, step, index) => dataUrl(shotFile(dir, task, step, index)));
  const payload = payloadFor(loaded, scenes, chapters);

  const html = fillPage(
    `<style>\n${playerCss(loaded)}\n  </style>`,
    `<script id="tutorial-data" type="application/json">${JSON.stringify(payload).replace(/</g, "\\u003c")}</script>`,
    `<script>\n${readAsset("player.js")}\n  </script>`
  );

  const out = outPath ?? path.join(dir, "tutorial.html");
  fs.writeFileSync(out, html, "utf8");
  const bytes = fs.statSync(out).size;

  return { out, scenes: scenes.length, chapters: chapters.length, bytes };
}

/** Carpeta autocontenida: index.html, assets/ y media/ en WebP. */
export async function buildTutorialFolder(loaded: LoadedManifest, outDir?: string): Promise<BuildResult> {
  const { manifest, dir } = loaded;
  const out = outDir ?? path.join(dir, "tutorial");
  fs.mkdirSync(path.join(out, "assets"), { recursive: true });

  const relative = new Map<string, string>();
  for (const task of manifest.tasks) {
    task.steps.forEach((step, index) => {
      const src = shotFile(dir, task, step, index);
      if (relative.has(src)) return;
      const name = stepImageName(step, index).replace(/\.png$/i, ".webp");
      relative.set(src, path.posix.join("media", task.id, name));
    });
  }

  const encoder = await openEncoder();
  let mediaBytes = 0;
  try {
    for (const [src, rel] of relative) {
      const dest = path.join(out, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const webp = await encoder.encode(fs.readFileSync(src));
      fs.writeFileSync(dest, webp);
      mediaBytes += webp.length;
    }
  } finally {
    await encoder.close();
  }

  const { scenes, chapters } = buildScenes(loaded, (task, step, index) => relative.get(shotFile(dir, task, step, index))!);
  const payload = payloadFor(loaded, scenes, chapters);

  fs.writeFileSync(path.join(out, "assets", "player.css"), playerCss(loaded), "utf8");
  fs.writeFileSync(path.join(out, "assets", "player.js"), readAsset("player.js"), "utf8");
  fs.writeFileSync(
    path.join(out, "assets", "data.js"),
    `window.DATA = ${JSON.stringify(payload).replace(/</g, "\\u003c")};\n`,
    "utf8"
  );

  const html = fillPage(
    '<link rel="stylesheet" href="assets/player.css">',
    '<script src="assets/data.js"></script>',
    '<script src="assets/player.js"></script>'
  );
  fs.writeFileSync(path.join(out, "index.html"), html, "utf8");

  const bytes = ["index.html", "assets/player.css", "assets/player.js", "assets/data.js"].reduce(
    (total, rel) => total + fs.statSync(path.join(out, rel)).size,
    mediaBytes
  );

  return { out, scenes: scenes.length, chapters: chapters.length, bytes, media: relative.size };
}

export { buildTaskScenes };

export type { Scene, Chapter };
export type ManifestForBuild = Manifest;
