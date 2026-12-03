import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Falla si un valor de credencial de entorno acaba escrito en el manifest o en la entrega.
const aquí = path.dirname(fileURLToPath(import.meta.url));
const manifest = fs.readFileSync(path.join(aquí, "tutorial.manifest.json"), "utf8");

const proyecto = path.join(aquí, "..");
const entregables = [];
const carpeta = path.join(proyecto, "tutorial");
if (fs.existsSync(carpeta)) {
  for (const rel of ["index.html", "assets/data.js", "assets/player.js", "assets/player.css"]) {
    const p = path.join(carpeta, rel);
    if (fs.existsSync(p)) entregables.push(fs.readFileSync(p, "utf8"));
  }
}
const unico = path.join(proyecto, "tutorial.html");
if (fs.existsSync(unico)) entregables.push(fs.readFileSync(unico, "utf8"));
const texto = [manifest, ...entregables].join("\n");

const filtrados = JSON.parse(manifest).tasks.flatMap((t) =>
  t.steps.filter((s) => s.value_env && s.secret !== true).map((s) => `${t.id}/${s.id}:${s.value_env}`)
);
const fugas = Object.entries(process.env)
  .filter(([k, v]) => k.startsWith("DEMO_") && v && v.length > 3)
  .filter(([, v]) => texto.includes(v))
  .map(([k]) => k);
const urls = manifest.match(/https?:\/\/[^" ]+/g) ?? [];

console.log(
  JSON.stringify(
    {
      revisados: entregables.length,
      noSecretos: filtrados,
      variablesEnEntregables: fugas,
      urls: [...new Set(urls)]
    },
    null,
    2
  )
);
if (filtrados.length || fugas.length) process.exitCode = 1;
