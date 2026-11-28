import fs from "node:fs";
import path from "node:path";
import { ManifestSchema, parseManifest, type Account, type DemoTask, type Manifest } from "../schema/manifest.schema.js";

export type LoadedManifest = {
  manifest: Manifest;
  /** Directorio que contiene docs/demo (la raíz del contrato). */
  dir: string;
  file: string;
};

const CANDIDATES = [
  "demo/tutorial.manifest.json",
  "docs/demo/tutorial.manifest.json",
  "tutorial.manifest.json"
];

/** Busca el manifest de un proyecto dentro de projects/<name>/. */
export function findProjectManifest(projectName: string, root = process.cwd()): string | null {
  const base = path.join(root, "projects", projectName);
  for (const rel of CANDIDATES) {
    const p = path.join(base, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/** Carga un manifest desde una ruta explícita (archivo o carpeta docs/demo). */
export function loadManifestFrom(explicitPath: string): LoadedManifest {
  const abs = path.resolve(explicitPath);
  const stat = fs.existsSync(abs) ? fs.statSync(abs) : null;
  if (!stat) throw new Error(`No existe la ruta del manifest: ${abs}`);

  let file = abs;
  if (stat.isDirectory()) {
    const candidate = path.join(abs, "tutorial.manifest.json");
    if (!fs.existsSync(candidate)) {
      throw new Error(`La carpeta no contiene tutorial.manifest.json: ${abs}`);
    }
    file = candidate;
  }

  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const manifest = ManifestSchema.parse(raw);
  return { manifest, dir: path.dirname(file), file };
}

/** Carga el manifest de un proyecto o una ruta explícita. Devuelve null si no hay. */
export function loadManifest(projectName: string | undefined, explicitPath?: string): LoadedManifest | null {
  if (explicitPath) return loadManifestFrom(explicitPath);
  if (!projectName) return null;
  const found = findProjectManifest(projectName);
  return found ? loadManifestFrom(found) : null;
}

export function accountFor(manifest: Manifest, task: DemoTask): Account | null {
  if (!task.account) return null;
  return manifest.accounts.find((a) => a.id === task.account) ?? null;
}

export function taskDir(root: string, projectName: string, task: DemoTask): string {
  return path.join(root, "projects", projectName, "tasks", task.id);
}

/** Valor de un paso: literal, o leído de una variable de entorno. */
export function resolveStepValue(step: { value?: string; value_env?: string }): string | undefined {
  if (step.value !== undefined) return step.value;
  if (step.value_env) return process.env[step.value_env];
  return undefined;
}

export { parseManifest };
