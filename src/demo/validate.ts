import fs from "node:fs";
import path from "node:path";
import type { LoadedManifest } from "./manifest.js";
import { stepImageName, taskMediaDir, type DemoStep } from "../schema/manifest.schema.js";

export type ValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    tasks: number;
    steps: number;
    images: number;
    rects: number;
    secrets: number;
  };
};

const EXTERNAL = /^(https?:)?\/\//i;

function walkStrings(value: unknown, visit: (s: string, at: string) => void, at = "") {
  if (typeof value === "string") visit(value, at);
  else if (Array.isArray(value)) value.forEach((v, i) => walkStrings(v, visit, `${at}[${i}]`));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) walkStrings(v, visit, at ? `${at}.${k}` : k);
  }
}

/**
 * Validación estática del contrato. No abre navegador.
 * Comprueba estructura, imágenes entregadas, rects y fuga de credenciales.
 */
export function validateManifest(loaded: LoadedManifest): ValidationResult {
  const { manifest, dir } = loaded;
  const errors: string[] = [];
  const warnings: string[] = [];
  let steps = 0;
  let images = 0;
  let rects = 0;
  let secrets = 0;

  const taskIds = new Set<string>();
  const accountIds = new Set(manifest.accounts.map((a) => a.id));

  if (manifest.accounts.length > 0 && !manifest.auth) {
    errors.push("accounts declarados pero falta el bloque auth (selectores de acceso).");
  }

  for (const task of manifest.tasks) {
    if (taskIds.has(task.id)) errors.push(`Tarea duplicada: ${task.id}`);
    taskIds.add(task.id);

    if (task.account && !accountIds.has(task.account)) {
      errors.push(`Tarea ${task.id}: account "${task.account}" no existe en accounts.`);
    }

    const mediaDir = path.join(dir, taskMediaDir(task));
    const stepIds = new Set<string>();

    task.steps.forEach((step, index) => {
      steps += 1;
      if (stepIds.has(step.id)) errors.push(`Tarea ${task.id}: paso duplicado "${step.id}".`);
      stepIds.add(step.id);

      if (!step.expect) warnings.push(`Tarea ${task.id} · paso ${step.id}: sin expect; no se puede verificar.`);

      const wantsRect = Boolean(step.target) || step.highlight.length > 0;
      if (wantsRect && step.rect) rects += 1;
      if (wantsRect && !step.rect) {
        warnings.push(`Tarea ${task.id} · paso ${step.id}: sin rect; se derivará del testid al grabar.`);
      }
      if (step.highlight.length > 0 && !step.rect) {
        const missing = step.highlight.filter((h) => !h.rect).map((h) => h.target.testid ?? h.target.label ?? h.target.role);
        if (missing.length > 0) warnings.push(`Tarea ${task.id} · paso ${step.id}: highlight sin rect (${missing.join(", ")}).`);
      }

      if (step.secret) {
        secrets += 1;
        if (step.value) errors.push(`Tarea ${task.id} · paso ${step.id}: paso secreto con valor literal; usa value_env.`);
      }

      if (step.action !== "wait") {
        const img = path.join(mediaDir, stepImageName(step, index));
        if (fs.existsSync(img)) images += 1;
        else errors.push(`Falta captura: ${path.relative(dir, img).replace(/\\/g, "/")}`);
      }
    });

    // Estado vacío: la tarea debe empezar en una ruta válida.
    if (!task.start_route) errors.push(`Tarea ${task.id}: falta start_route.`);
  }

  // Credenciales por entorno.
  for (const account of manifest.accounts) {
    for (const env of [account.user_env, account.pass_env]) {
      if (!process.env[env]) warnings.push(`Variable de entorno no definida: ${env} (cuenta ${account.id}).`);
    }
  }
  for (const task of manifest.tasks) {
    for (const step of task.steps) {
      if (step.value_env && !process.env[step.value_env]) {
        warnings.push(`Variable de entorno no definida: ${step.value_env} (paso ${step.id}).`);
      }
    }
  }

  // Regla R9: cero URLs externas fuera de base_url.
  const allowed = new Set([manifest.app.base_url]);
  walkStrings(manifest, (s, at) => {
    if (EXTERNAL.test(s) && !allowed.has(s) && !at.includes("base_url")) {
      errors.push(`URL externa en ${at}: ${s}`);
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { tasks: manifest.tasks.length, steps, images, rects, secrets }
  };
}
