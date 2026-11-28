#!/usr/bin/env node
// Validación rápida de contrato sin navegador.
// Uso: node skills/demo-tutorial/scripts/validate-manifest.mjs <ruta/docs/demo|manifest.json>
import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
if (!input) {
  console.error("Uso: node validate-manifest.mjs <ruta/docs/demo|manifest.json>");
  process.exit(2);
}

const abs = path.resolve(input);
const file = fs.statSync(abs).isDirectory() ? path.join(abs, "tutorial.manifest.json") : abs;
const dir = path.dirname(file);
const m = JSON.parse(fs.readFileSync(file, "utf8"));
const errors = [];
const warnings = [];

if (m.contract !== 1) errors.push(`contract debe ser 1, recibido: ${m.contract}`);
if (!m.app?.name || !m.app?.base_url) errors.push("app.name y app.base_url son obligatorios");
if (!Array.isArray(m.tasks) || m.tasks.length === 0) errors.push("tasks vacío");

for (const task of m.tasks ?? []) {
  const mediaDir = path.join(dir, task.media ?? `media/${task.id}/`);
  const seen = new Set();
  for (const [i, step] of (task.steps ?? []).entries()) {
    if (seen.has(step.id)) errors.push(`${task.id}: id duplicado ${step.id}`);
    seen.add(step.id);
    if (!step.say) errors.push(`${task.id}/${step.id}: falta say`);
    if (!step.hint) warnings.push(`${task.id}/${step.id}: falta hint`);
    if (!step.expect) warnings.push(`${task.id}/${step.id}: falta expect`);
    const wantsRect = Boolean(step.target) || (step.highlight?.length ?? 0) > 0;
    if (wantsRect && !step.rect) warnings.push(`${task.id}/${step.id}: sin rect (derivable al grabar)`);
    if (step.secret && step.value) errors.push(`${task.id}/${step.id}: secreto con value literal`);
    if (step.action !== "wait") {
      const image = step.image ?? `${String(i + 1).padStart(2, "0")}-${step.id.replace(/^\d+-/, "")}.png`;
      const img = path.join(mediaDir, image);
      if (!fs.existsSync(img)) errors.push(`Falta captura: ${path.relative(dir, img).replace(/\\/g, "/")}`);
    }
  }
}

const report = { ok: errors.length === 0, errors, warnings, file };
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
