import fs from "node:fs";
import path from "node:path";

const proyecto = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena";
const carpeta = path.join(proyecto, "tutorial");
const unico = path.join(proyecto, "tutorial.html");

let html;
let data;
let modo;
if (fs.existsSync(path.join(carpeta, "index.html"))) {
  modo = "carpeta";
  html = fs.readFileSync(path.join(carpeta, "index.html"), "utf8");
  const datos = fs.readFileSync(path.join(carpeta, "assets", "data.js"), "utf8");
  data = JSON.parse(datos.slice(datos.indexOf("=") + 1).trim().replace(/;$/, ""));
} else {
  modo = "archivo-unico";
  html = fs.readFileSync(unico, "utf8");
  const bloque = html.match(/<script[^>]*id="tutorial-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!bloque) throw new Error("sin tutorial-data");
  data = JSON.parse(bloque[1]);
}

const scenes = data.scenes;
const externas = [...html.matchAll(/https?:\/\/[^\s"'<]+/g)].map((m) => m[0]);
const sinImagen = scenes.filter((s) => {
  const src = String(s.image ?? "");
  if (modo === "carpeta") return !src.startsWith("media/") || !fs.existsSync(path.join(carpeta, src));
  return !src.startsWith("data:image/");
});
const conRect = scenes.filter((s) => s.rect || s.overlays?.some((o) => o.rect));
const rects = scenes.reduce(
  (n, s) => n + (s.rect ? 1 : 0) + (s.overlays?.filter((o) => o.rect).length ?? 0),
  0
);

console.log(JSON.stringify({
  modo,
  chapters: data.chapters?.length ?? null,
  scenes: scenes.length,
  sinImagen: sinImagen.length,
  conRect: conRect.length,
  rects,
  escrituras: scenes.filter((s) => s.typing).length,
  overlaysResiduales: scenes.filter((s) => s.action !== "type" && s.overlays?.length).length,
  urlsExternas: [...new Set(externas)].slice(0, 10),
  claves: Object.keys(data),
}, null, 2));
