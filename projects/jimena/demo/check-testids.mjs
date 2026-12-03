import fs from "node:fs";
import path from "node:path";

const raiz = "F:/REPOSITORIOS GitHUB/Jimena/output/erp-portable/app/resources/views";
const manifest = JSON.parse(
  fs.readFileSync("projects/jimena/demo/tutorial.manifest.json", "utf8")
);

function blades(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? blades(p) : e.name.endsWith(".blade.php") ? [p] : [];
  });
}

const disponibles = new Set();
const dinamicos = [];
const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
for (const file of blades(raiz)) {
  const texto = fs.readFileSync(file, "utf8");
  const matches = [
    ...texto.matchAll(/data-testid="([^"]+)"/g),
    ...texto.matchAll(/data-testid='([^']+)'/g)
  ];
  for (const m of matches) {
    const id = m[1];
    if (!id.includes("{{")) {
      disponibles.add(id);
      continue;
    }
    const literales = [...id.matchAll(/['"]([a-z0-9_-]+)['"]/gi)].map((m) => m[1]);
    if (literales.length) {
      literales.forEach((literal) => disponibles.add(literal));
      continue;
    }
    const patron = id.split(/\{\{[^}]*\}\}/).map(escapa).join(".+");
    dinamicos.push(new RegExp(`^${patron}$`));
  }
}

const usados = new Map();
const add = (id, where) => {
  if (!id) return;
  if (!usados.has(id)) usados.set(id, new Set());
  usados.get(id).add(where);
};
for (const a of Object.values(manifest.auth?.login ?? {})) add(a.testid, "auth.login");
add(manifest.auth?.success?.testid, "auth.success");
for (const task of manifest.tasks) {
  for (const step of task.steps) {
    add(step.target?.testid, `${task.id}/${step.id}`);
    add(step.expect?.testid, `${task.id}/${step.id}/expect`);
    for (const h of step.highlight ?? []) add(h.target?.testid, `${task.id}/${step.id}/highlight`);
  }
}

const falta = [...usados.keys()]
  .filter((id) => !disponibles.has(id) && !dinamicos.some((re) => re.test(id)))
  .sort();
console.log(`vistas=${blades(raiz).length} testids_disponibles=${disponibles.size} usados=${usados.size}`);
for (const id of falta) console.log(`FALTA ${id} <- ${[...usados.get(id)].join(", ")}`);
if (!falta.length) console.log("Todos los testids del manifest existen.");
