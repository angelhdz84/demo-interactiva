// Empaqueta docs/demo desde el manifest grabado: copia capturas, inyecta rects,
// escribe los guiones y el README. No imprime ni copia credenciales.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aquí = path.dirname(fileURLToPath(import.meta.url));
const proyecto = path.join(aquí, "..");
const manifestPath = path.join(aquí, "tutorial.manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

function lecturas() {
  const texto = fs.readFileSync(path.join(aquí, "record-all.txt"), "utf8").replace(/\u001b\[[0-9;]*m/g, "");
  const coincidencia = texto.match(/\[\s*\{[\s\S]*\}\s*\]\s*$/);
  if (!coincidencia) throw new Error("record-all.txt sin JSON de ejecución");
  return JSON.parse(coincidencia[0]);
}

const ejecuciones = lecturas();
if (ejecuciones.length !== manifest.tasks.length) {
  throw new Error(`ejecuciones ${ejecuciones.length} != tareas ${manifest.tasks.length}`);
}

for (const ejecución of ejecuciones) {
  if (!ejecución.ok) throw new Error(`tarea ${ejecución.id} falló: ${ejecución.steps.filter((s) => !s.ok).map((s) => s.id).join(", ")}`);
  const tarea = manifest.tasks.find((t) => t.id === ejecución.id);
  if (!tarea) throw new Error(`tarea ${ejecución.id} no está en el manifest`);
  const media = path.join(aquí, tarea.media ?? `media/${tarea.id}/`);
  fs.mkdirSync(media, { recursive: true });
  if (ejecución.steps.length !== tarea.steps.length) {
    throw new Error(`pasos grabados ${ejecución.steps.length} != pasos del manifest ${tarea.steps.length} en ${tarea.id}`);
  }

  tarea.steps.forEach((paso, i) => {
    const corrida = ejecución.steps[i];
    const nombre = paso.image ?? `${String(i + 1).padStart(2, "0")}-${paso.action}.png`;
    const origen = path.join(proyecto, "tasks", tarea.id, "shots", `${String(i + 1).padStart(2, "0")}-${paso.action}.png`);
    if (!fs.existsSync(origen)) throw new Error(`falta captura ${origen}`);
    fs.copyFileSync(origen, path.join(media, nombre));
    if (corrida.rect) {
      paso.rect = corrida.rect;
      if (paso.highlight?.length === 1) paso.highlight[0].rect = corrida.rect;
    }
  });

  const guion = [
    `# ${tarea.title}`,
    "",
    `- **Rol:** ${tarea.role}`,
    `- **Objetivo:** ${tarea.goal}`,
    `- **Ruta inicial:** \`${tarea.start_route}\``,
    "",
    ...tarea.steps.flatMap((paso, i) => [
      `## ${String(i + 1).padStart(2, "0")} · ${paso.action}`,
      "",
      paso.say,
      "",
      paso.hint ? `Pista: ${paso.hint}` : "",
      "",
    ]),
  ].join("\n");
  fs.mkdirSync(path.join(aquí, "tour"), { recursive: true });
  fs.writeFileSync(path.join(aquí, "tour", `${tarea.id}.md`), guion, "utf8");
}

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

const destinoAssets = path.join(aquí, "assets");
fs.mkdirSync(destinoAssets, { recursive: true });
const logo = "F:\\REPOSITORIOS GitHUB\\Jimena\\output\\erp-portable\\app\\public\\brand\\logo_horizontal_fondo_vino.svg";
if (fs.existsSync(logo)) fs.copyFileSync(logo, path.join(destinoAssets, path.basename(logo)));

const contrato = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\skills\\demo-interactiva\\references\\contract.md";
fs.copyFileSync(contrato, path.join(aquí, "CONTRACT.md"));

const roles = [...new Set(manifest.tasks.map((t) => t.role))].join(", ");
const tareas = manifest.tasks.map((t) => t.id).join(", ");
const pasos = manifest.tasks.reduce((n, t) => n + t.steps.length, 0);
const readme = `# Demo interactiva · ${manifest.app.name}

Contrato v1 con ${manifest.tasks.length} tareas y ${pasos} pasos.
Roles: ${roles}. Tareas: ${tareas}.

## Requisitos

- ERP portable en \`F:\\REPOSITORIOS GitHUB\\Jimena\\output\\erp-portable\`.
- MySQL, PHP 8.3 y Nginx del paquete portable.
- Node 20+ y dependencias de \`F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\` para verificar y renderizar.
- Credenciales solo por variables de entorno. No hay credenciales en este directorio.

## Arranque

1. Instalar dependencias del ERP desde \`output\\erp-portable\\app\`: \`composer install && npm install && npm run build\`.
2. Arrancar MySQL, PHP-CGI y Nginx con \`Iniciar ERP.bat\` desde \`output\\erp-portable\`.
3. Comprobar salud en \`http://127.0.0.1:8080/login\`.

## Reset

Desde \`output\\erp-portable\\app\`:

\`\`\`bash
php artisan migrate:fresh --seed --force --no-interaction
\`\`\`

El seed es idempotente y deja la fecha fija \`${manifest.demo.frozen_date}\` con el modo estable \`${manifest.demo.mode_param}\`.

## Credenciales por entorno

Las cuentas del manifest solo declaran nombres de variable:

${manifest.accounts.map((c) => `- ${c.role}: \`${c.user_env}\`, \`${c.pass_env}\``).join("\n")}

Define esas variables en tu entorno antes de grabar o verificar. No las escribas en archivos.

## Verificación

Desde \`F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\`:

\`\`\`bash
npm run plan -- --project jimena
npm run verify -- --project jimena
npm run render -- --project jimena --manifest projects/jimena/demo/tutorial.manifest.json --html --out projects/jimena/tutorial.html
\`\`\`

## Handoff

\`\`\`
repo:      F:\\REPOSITORIOS GitHUB\\Jimena\\output\\erp-portable\\app
base_url:  ${manifest.app.base_url}
start:     ${manifest.run.start}
contract:  F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena\\demo
dataset:   ${manifest.demo.dataset}
roles:     ${roles}
tasks:     ${tareas}
\`\`\`
`;
fs.writeFileSync(path.join(aquí, "README.md"), readme, "utf8");

console.log(JSON.stringify({ tareas: manifest.tasks.length, pasos, media: path.join(aquí, "media") }, null, 2));
