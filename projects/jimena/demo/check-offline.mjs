import fs from "node:fs";
import path from "node:path";

// Comprueba que la entrega no dependa de la red: sin URLs absolutas ni rutas fuera de la carpeta.
const proyecto = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena";
const carpeta = path.join(proyecto, "tutorial");

const leer = (rel) => {
  const p = path.join(carpeta, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
};

const archivos = ["index.html", "assets/player.css", "assets/player.js", "assets/data.js"].filter((rel) =>
  fs.existsSync(path.join(carpeta, rel))
);
const externos = [];
const absolutos = [];
for (const rel of archivos) {
  const texto = leer(rel);
  for (const m of texto.matchAll(/(?:src|href)=["']([^"']+)["']|url\(["']?([^"')]+)["']?\)/g)) {
    const valor = m[1] ?? m[2] ?? "";
    if (/^(https?:)?\/\//i.test(valor)) externos.push(`${rel}: ${valor}`);
    if (/^[a-zA-Z]:[\\/]/.test(valor) || valor.startsWith("/")) absolutos.push(`${rel}: ${valor}`);
  }
}

const media = fs.existsSync(path.join(carpeta, "media"))
  ? fs.readdirSync(path.join(carpeta, "media"), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => e.name)
  : [];
const noWebp = media.filter((n) => !n.endsWith(".webp"));

console.log(JSON.stringify({
  archivos,
  media: media.length,
  noWebp: noWebp.slice(0, 5),
  recursosExternos: [...new Set(externos)].slice(0, 10),
  rutasAbsolutas: [...new Set(absolutos)].slice(0, 10),
}, null, 2));

if (externos.length || absolutos.length || noWebp.length || media.length === 0) process.exitCode = 1;
