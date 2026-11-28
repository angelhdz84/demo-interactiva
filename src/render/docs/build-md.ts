import fs from "node:fs";
import path from "node:path";
import { parseSteps } from "../../schema/steps.schema.js";
import type { ProjectConfig } from "../../schema/config.schema.js";

function esc(s: string) {
  return s.replace(/[|`]/g, "\\$&");
}

export async function buildTask(_config: ProjectConfig, taskId: string, projectDir: string) {
  const taskDir = path.join(projectDir, "tasks", taskId);
  const stepsPath = path.join(taskDir, "steps.json");
  const doc = parseSteps(JSON.parse(fs.readFileSync(stepsPath, "utf8")));

  const lines: string[] = [];
  lines.push(`---`);
  lines.push(`title: ${doc.goal}`);
  lines.push(`role: ${doc.role}`);
  lines.push(`project: ${doc.project}`);
  lines.push(`task: ${doc.task}`);
  lines.push(`locale: ${doc.locale}`);
  lines.push(`generated_at: ${doc.generated_at ?? ""}`);
  lines.push(`---`);
  lines.push("");
  lines.push(`# ${doc.goal}`);
  lines.push("");
  lines.push(`**Rol:** ${doc.role}  `);
  lines.push(`**Proyecto:** ${doc.project}  `);
  if (doc.base_url) lines.push(`**Entorno:** ${doc.base_url}  `);
  lines.push("");
  lines.push(`## Antes de empezar`);
  lines.push("");
  lines.push(`- Usa un entorno de demo/prueba. No uses datos reales.`);
  lines.push(`- Verifica que tienes acceso con el rol indicado.`);
  lines.push("");
  lines.push(`## Pasos`);
  lines.push("");

  doc.shots.forEach((s, i) => {
    lines.push(`### ${i + 1}. ${esc(s.caption)}`);
    lines.push("");
    lines.push(s.say);
    lines.push("");
    if (s.target) lines.push(`- **Acción:** \`${s.action}\` en \`${esc(s.target)}\``);
    else lines.push(`- **Acción:** \`${s.action}\``);
    if (s.url) lines.push(`- **Pantalla:** ${s.url}`);
    lines.push("");
    const rel = s.file.replace(/\\/g, "/");
    lines.push(`![Paso ${i + 1}: ${esc(s.caption)}](${rel})`);
    if (s.rect) {
      lines.push("");
      lines.push(`<small>Zona destacada: x=${s.rect.x}, y=${s.rect.y}, w=${s.rect.w}, h=${s.rect.h}</small>`);
    }
    lines.push("");
  });

  lines.push(`## Resultado esperado`);
  lines.push("");
  lines.push(`Completaste el flujo "${doc.goal}" para el rol ${doc.role}.`);
  lines.push("");
  lines.push(`## Si algo no coincide`);
  lines.push("");
  lines.push(`- La interfaz pudo cambiar. Ejecuta \`npm run dev -- verify --project ${doc.project} --task ${doc.task}\`.`);
  lines.push(`- Si el paso falla, revisa que estás en entorno demo y con el rol correcto.`);

  const outPath = path.join(taskDir, "manual.md");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  return outPath;
}
